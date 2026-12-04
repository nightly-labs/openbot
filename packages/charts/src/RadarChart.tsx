import { scaleLinear } from "d3-scale";
import { createMemo, createSignal, For, Show } from "solid-js";
import { axisValueFormat, formatValue as defaultFormatValue, numericCell } from "./chart-format";
import { createChartHover } from "./chart-hover";
import {
  createEnterClock,
  createMorph,
  createSpring,
  lerp,
  REVEAL_EASE,
  type SpringPhysics,
  springAt,
  tweenAt,
} from "./chart-motion";
import {
  ariaFlag,
  ChartDataTable,
  ChartHeader,
  ChartTooltip,
  createRowTitle,
  plotStyle,
  showLegend,
  sidePlacement,
  type TooltipState,
} from "./chart-parts";
import { estimateLabelWidth, seriesValues } from "./chart-scales";
import { createSeriesState } from "./chart-series";
import { createElementSize } from "./chart-size";
import type { ChartFrameProps } from "./chart-types";
import "./matrix-charts.css";

const MARGIN = 60;
const DEFAULT_LEVELS = 5;
const DEFAULT_MAX = 100;
const DEFAULT_ASPECT = "3 / 2";
const LABEL_OFFSET = 24;
const TOOLTIP_CHROME_HEIGHT = 48;
const TOOLTIP_ROW_HEIGHT = 24;
const POINT_RADIUS = 4;
const ACTIVE_POINT_RADIUS = 6;
const RING_STAGGER = 80;
const SPOKE_STAGGER = 50;
const LEVEL_LABEL_STAGGER = 60;
const LEVEL_LABEL_MS = 300;
const METRIC_LABEL_STAGGER = 80;
const METRIC_LABEL_MS = 500;
const AREA_LEAD = 200;
const AREA_STAGGER = 150;
const AREA_MS = 1100;
const SETTLE_MS = 600;
const RING_SPRING: SpringPhysics = { stiffness: 100, damping: 15 };
const SPOKE_SPRING: SpringPhysics = { stiffness: 80, damping: 15 };
const SKELETON_RINGS = [0.36, 0.68, 1];
const SKELETON_SIDES = 5;
const SKELETON_RADIUS = 40;
const FULL_TURN = Math.PI * 2;

export type RadarChartProps = ChartFrameProps &
  Readonly<{
    max?: number;
    levels?: number;
    points?: boolean;
  }>;

type Point = Readonly<{ x: number; y: number }>;

type RadarShape = readonly (readonly number[])[];

type Polygon = Readonly<{ key: string; color: string; index: number; points: readonly Point[]; d: string }>;

type Spoke = Readonly<{ index: number; x: number; y: number }>;

type RadarLabel = Readonly<{ index: number; text: string; x: number; y: number; opacity: number }>;

const SKELETON_POLYGONS = SKELETON_RINGS.map((share) =>
  Array.from({ length: SKELETON_SIDES }, (_, index) => {
    const angle = (index * FULL_TURN) / SKELETON_SIDES - Math.PI / 2;
    const reach = share * SKELETON_RADIUS;
    return `${(Math.cos(angle) * reach).toFixed(2)},${(Math.sin(angle) * reach).toFixed(2)}`;
  }).join(" "),
);

export function RadarChart(props: RadarChartProps) {
  const [size, measure] = createElementSize();
  const series = createSeriesState(() => props.series);
  const [hovered, setHovered] = createSignal<string | null>(null);
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const formatMetric = createRowTitle(props);
  const levels = () => Math.max(1, Math.round(props.levels ?? DEFAULT_LEVELS));
  const count = () => props.data.length;
  const angleOf = (index: number) => (index * FULL_TURN) / Math.max(1, count()) - Math.PI / 2;

  const maxValue = createMemo(() => {
    if (props.max !== undefined && props.max > 0) return props.max;
    const high = Math.max(0, ...seriesValues(props.data, props.series));
    if (high <= DEFAULT_MAX) return DEFAULT_MAX;
    return scaleLinear().domain([0, high]).nice().domain()[1] ?? high;
  });

  const layout = createMemo(() => {
    const { width, height } = size();
    return {
      width,
      height,
      cx: width / 2,
      cy: height / 2,
      radius: Math.max(0, (Math.min(width, height) - MARGIN * 2) / 2),
    };
  });
  const ready = () => layout().radius > 0 && count() >= 3;

  const shares = createMemo(
    (): RadarShape =>
      props.series.map((entry) =>
        props.data.map((row) => Math.min(1, Math.max(0, (numericCell(row[entry.key]) ?? 0) / maxValue()))),
      ),
  );
  const shape = createMorph<RadarShape>({
    target: shares,
    trigger: () => shares().flat(),
    mix: (from, to, progress) =>
      to.map((values, seriesIndex) =>
        values.map((value, metric) => lerp(from[seriesIndex]?.[metric] ?? 0, value, progress)),
      ),
    enabled: () => props.animate !== false,
  });

  const areaDelay = (index: number) => levels() * RING_STAGGER + AREA_LEAD + index * AREA_STAGGER;
  const labelDelay = () => (levels() * RING_STAGGER) / 2;
  const clock = createEnterClock(
    () => ready() && props.loading !== true,
    () => areaDelay(Math.max(0, props.series.length - 1)) + AREA_MS + SETTLE_MS,
  );
  const elapsed = () => (props.animate === false ? Number.POSITIVE_INFINITY : clock());

  const at = (index: number, reach: number): Point => ({
    x: layout().cx + Math.cos(angleOf(index)) * reach,
    y: layout().cy + Math.sin(angleOf(index)) * reach,
  });

  const rings = createMemo(() => {
    const frame = layout();
    const time = elapsed();
    return Array.from({ length: levels() }, (_, level) => {
      const grow = springAt(time, level * RING_STAGGER, RING_SPRING);
      const reach = (frame.radius * (level + 1) * Math.max(0, grow)) / levels();
      return {
        points: props.data.map((_, index) => at(index, reach)),
        opacity: Math.min(1, Math.max(0, grow)),
      };
    }).map((ring) => ({ opacity: ring.opacity, d: pathOf(ring.points) }));
  });

  const spokeGrowth = createMemo(() => {
    const time = elapsed();
    return props.data.map((_, index) => Math.max(0, springAt(time, index * SPOKE_STAGGER, SPOKE_SPRING)));
  });

  const spokes = createMemo((): Spoke[] =>
    spokeGrowth().map((grow, index) => ({ index, ...at(index, layout().radius * grow) })),
  );

  const polygons = createMemo((): Polygon[] => {
    const frame = layout();
    const time = elapsed();
    const values = shape();
    return series.visible().map((entry) => {
      const reveal = tweenAt(time, areaDelay(entry.index), AREA_MS, REVEAL_EASE);
      const points = (values[entry.index] ?? []).map((share, index) => at(index, frame.radius * share * reveal));
      return { key: entry.key, color: entry.color, index: entry.index, points, d: pathOf(points) };
    });
  });

  const metricLabels = createMemo((): RadarLabel[] => {
    const time = elapsed();
    const reach = layout().radius + LABEL_OFFSET;
    return props.data.map((row, index) => {
      const point = at(index, reach * (spokeGrowth()[index] ?? 0));
      const opacity = tweenAt(time, labelDelay() + index * METRIC_LABEL_STAGGER, METRIC_LABEL_MS, easeOut);
      return { index, text: formatMetric(row), x: point.x, y: point.y, opacity };
    });
  });

  const levelLabels = createMemo((): RadarLabel[] => {
    if (props.valueAxis === false) return [];
    const frame = layout();
    const time = elapsed();
    const values = Array.from({ length: levels() }, (_, level) => ((level + 1) * maxValue()) / levels());
    const format = axisValueFormat(values);
    return values.map((value, level) => ({
      index: level,
      text: format(value),
      x: frame.cx,
      y: frame.cy - (frame.radius * (level + 1)) / levels(),
      opacity: tweenAt(time, labelDelay() + level * LEVEL_LABEL_STAGGER, LEVEL_LABEL_MS, easeOut),
    }));
  });

  const hover = createChartHover(() => ({ start: 0, end: count() - 1 }));
  const activeMetric = () => hover.hover.index;
  const shownMetric = createMemo<number | null>((previous) => activeMetric() ?? previous ?? null);
  const isActive = () => activeMetric() !== null;
  const anchor = createMemo(() => {
    const index = shownMetric() ?? 0;
    const label = at(index, layout().radius + LABEL_OFFSET);
    const placement = sidePlacement(label.x, layout().width);
    const row = props.data[index];
    const halfWidth = row ? estimateLabelWidth([formatMetric(row)]) / 2 : 0;
    const halfHeight = (TOOLTIP_CHROME_HEIGHT + series.visible().length * TOOLTIP_ROW_HEIGHT) / 2;
    const y = Math.max(halfHeight, Math.min(layout().height - halfHeight, label.y));
    return { x: placement === "left" ? label.x - halfWidth : label.x + halfWidth, y, placement };
  });
  const tooltipX = createSpring(() => anchor().x, isActive);
  const tooltipY = createSpring(() => anchor().y, isActive);

  const tooltip = createMemo((): TooltipState => {
    const metric = shownMetric();
    const row = metric === null ? undefined : props.data[metric];
    return {
      visible: isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: layout().width,
      placement: anchor().placement,
      title: row ? formatMetric(row) : "",
      rows: series.visible().flatMap((entry) => {
        const value = numericCell(row?.[entry.key]);
        if (value === null) return [];
        return [{ key: entry.key, label: entry.label, color: entry.color, value: formatValue(value) }];
      }),
    };
  });

  const metricAt = (pointerX: number, pointerY: number) => {
    const frame = layout();
    const dx = pointerX - frame.cx;
    const dy = pointerY - frame.cy;
    if (Math.hypot(dx, dy) > frame.radius + LABEL_OFFSET || count() === 0) return null;
    const step = FULL_TURN / count();
    const turn = (Math.atan2(dy, dx) + Math.PI / 2 + FULL_TURN) % FULL_TURN;
    return Math.round(turn / step) % count();
  };

  const focusSeries = (key: string | null) => {
    setHovered(key);
    series.focus(key);
  };
  const isSeriesActive = (key: string) => hovered() === key;
  const isSeriesDimmed = (key: string) => {
    const current = hovered();
    return current === null ? series.isDimmed(key) : current !== key;
  };
  const pointRadius = (key: string, metric: number) =>
    isSeriesActive(key) || activeMetric() === metric ? ACTIVE_POINT_RADIUS : POINT_RADIUS;
  const centerStyle = () => ({ "--chart-radar-center": `${layout().cx}px ${layout().cy}px` });

  return (
    <figure class="openbot-chart openbot-chart-radar" aria-busy={ariaFlag(props.loading === true)}>
      <ChartHeader legend={showLegend(props)} series={series} />
      <div
        ref={measure}
        class="openbot-chart-plot"
        style={plotStyle({ height: props.height, aspectRatio: props.aspectRatio ?? DEFAULT_ASPECT })}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          hover.select(metricAt(event.clientX - bounds.left, event.clientY - bounds.top), null);
        }}
        onPointerLeave={() => {
          hover.clear();
          focusSeries(null);
        }}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.onKeyDown(event)}
      >
        <Show
          when={props.loading !== true}
          fallback={
            <svg
              class="openbot-chart-radar-skeleton"
              viewBox="-50 -50 100 100"
              width="100%"
              height="100%"
              aria-hidden="true"
            >
              <For each={SKELETON_POLYGONS}>
                {(points) => <polygon points={points} vector-effect="non-scaling-stroke" />}
              </For>
            </svg>
          }
        >
          <Show when={ready()}>
            <svg
              class="openbot-chart-svg"
              width={layout().width}
              height={layout().height}
              style={centerStyle()}
              aria-hidden="true"
            >
              <For each={rings()} keyed={false}>
                {(ring) => <path class="openbot-chart-radar-ring" d={ring().d} opacity={ring().opacity} />}
              </For>
              <For each={spokes()} keyed={false}>
                {(spoke) => (
                  <line
                    class={["openbot-chart-radar-spoke", { "is-active": activeMetric() === spoke().index }]}
                    x1={layout().cx}
                    y1={layout().cy}
                    x2={spoke().x}
                    y2={spoke().y}
                  />
                )}
              </For>
              <For each={polygons()} keyed={false}>
                {(polygon) => (
                  <g
                    class={[
                      "openbot-chart-radar-series",
                      {
                        "is-active": isSeriesActive(polygon().key),
                        "is-dimmed": isSeriesDimmed(polygon().key),
                      },
                    ]}
                    onPointerEnter={() => focusSeries(polygon().key)}
                    onPointerLeave={() => focusSeries(null)}
                  >
                    <path
                      class="openbot-chart-radar-area"
                      d={polygon().d}
                      fill={polygon().color}
                      stroke={polygon().color}
                    />
                    <Show when={props.points !== false}>
                      <For each={polygon().points} keyed={false}>
                        {(point, index) => (
                          <circle
                            class="openbot-chart-radar-point"
                            cx={point().x}
                            cy={point().y}
                            r={pointRadius(polygon().key, index)}
                            fill={polygon().color}
                          />
                        )}
                      </For>
                    </Show>
                  </g>
                )}
              </For>
            </svg>
            <div class="openbot-chart-labels" aria-hidden="true">
              <For each={levelLabels()} keyed={false}>
                {(label) => (
                  <span
                    class="openbot-chart-radar-level"
                    style={{ left: `${label().x}px`, top: `${label().y}px`, opacity: label().opacity }}
                  >
                    {label().text}
                  </span>
                )}
              </For>
              <For each={metricLabels()} keyed={false}>
                {(label) => (
                  <span
                    class={["openbot-chart-radar-metric", { "is-active": activeMetric() === label().index }]}
                    style={{ left: `${label().x}px`, top: `${label().y}px`, opacity: label().opacity }}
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
      <ChartDataTable
        data={props.data}
        x={props.x}
        xLabel={props.xLabel}
        series={props.series}
        title={props.title}
        formatValue={props.formatValue}
        formatX={props.formatX}
      />
    </figure>
  );
}

function pathOf(points: readonly Point[]): string {
  if (points.length === 0) return "";
  return `M${points.map((point) => `${point.x},${point.y}`).join("L")}Z`;
}

function easeOut(progress: number): number {
  return 1 - (1 - progress) ** 3;
}
