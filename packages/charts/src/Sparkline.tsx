import { createMemo, createSignal, createUniqueId, Show } from "solid-js";
import { formatValue as defaultFormatValue } from "./chart-format";
import { createIntro, createMorph, createSpring, SOFT_SPRING } from "./chart-motion";
import { ChartDataTable, ChartTooltip, createRowTitle, seriesColor, type TooltipState } from "./chart-parts";
import { xCell } from "./chart-scales";
import { createElementSize } from "./chart-size";
import { createChartSync, xKey } from "./chart-sync";
import type { ChartCurve, ChartRow, ChartValueFormat, ChartXFormat } from "./chart-types";
import {
  lastDefinedPoint,
  mixSparklineLayout,
  type SparklineKind,
  sparklineAreaPath,
  sparklineBarSegment,
  sparklineBarsPath,
  sparklineBarWidth,
  sparklineDomain,
  sparklineIndexAtX,
  sparklineLayout,
  sparklineLinePath,
  sparklinePadding,
  sparklineValues,
} from "./sparkline-geometry";
import "./sparkline.css";

const DEFAULT_HEIGHT = 32;
const LINE_PADDING = 4;
const BAR_PADDING = 2;
const STROKE_WIDTH = 1.5;
const BAR_GAP = 2;
const BAR_RADIUS = 1;
const DOT_RADIUS = 3;
const AREA_OPACITY = 0.3;
const LINE_INACTIVE_OPACITY = 0.5;
const BAR_INACTIVE_OPACITY = 0.4;
const ENTER_MS = 900;

export type SparklineVariant = "line" | "area" | "bar";

export type SparklineCrosshair = "dashed" | "solid" | "gradient" | "none";

export type SparklineProps = Readonly<{
  data: readonly ChartRow[];
  x: string;
  value: string;
  title: string;
  label?: string;
  xLabel?: string;
  variant?: SparklineVariant;
  color?: string;
  height?: number;
  width?: number;
  curve?: ChartCurve;
  strokeWidth?: number;
  endDot?: boolean;
  dot?: boolean;
  crosshair?: SparklineCrosshair;
  highlight?: boolean;
  hoverValue?: boolean;
  interactive?: boolean;
  min?: number;
  max?: number;
  includeZero?: boolean;
  animate?: boolean;
  syncId?: string;
  hoverIndex?: number | null;
  onHoverChange?: (index: number | null) => void;
  formatValue?: ChartValueFormat;
  formatX?: ChartXFormat;
}>;

export function Sparkline(props: SparklineProps) {
  const id = createUniqueId();
  const [size, measure] = createElementSize();
  const [ownIndex, setOwnIndex] = createSignal<number | null>(null);
  let lastIndex: number | null = null;

  const variant = () => props.variant ?? "line";
  const isBar = () => variant() === "bar";
  const kind = (): SparklineKind => (isBar() ? "band" : "point");
  const height = () => props.height ?? DEFAULT_HEIGHT;
  const padding = () => sparklinePadding(isBar() ? BAR_PADDING : LINE_PADDING);
  const strokeWidth = () => props.strokeWidth ?? STROKE_WIDTH;
  const label = () => props.label ?? props.title;
  const color = () => seriesColor({ key: props.value, label: label(), color: props.color }, 0);
  const animated = () => props.animate !== false;
  const highlights = () => !isBar() && props.highlight !== false;
  const crosshair = () => props.crosshair ?? "dashed";
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const formatRowX = createRowTitle(props);
  const tableSeries = () => [{ key: props.value, label: label() }];

  const values = createMemo(() => sparklineValues(props.data, props.value));
  const target = createMemo(() =>
    sparklineLayout(values(), {
      width: size().width,
      height: height(),
      padding: padding(),
      kind: kind(),
      domain: sparklineDomain(values(), {
        min: props.min,
        max: props.max,
        includeZero: props.includeZero ?? isBar(),
      }),
    }),
  );
  const layout = createMorph({
    target,
    trigger: () => [props.data, props.value],
    mix: mixSparklineLayout,
    enabled: animated,
  });

  const paths = createMemo(() => {
    const current = layout();
    const curve = props.curve ?? "monotone";
    return {
      line: isBar() ? "" : sparklineLinePath(current.points, curve),
      area: variant() === "area" ? sparklineAreaPath(current.points, curve, current.baselineY) : "",
      bars: isBar() ? sparklineBarsPath(current, BAR_GAP, BAR_RADIUS) : "",
    };
  });

  const rowKeys = createMemo(() => props.data.map((row) => xKey(xCell(row, props.x))));
  const followed = createChartSync(() => props.syncId, rowKeys, ownIndex);
  const activeIndex = () => {
    if (props.hoverIndex !== undefined) return props.hoverIndex;
    return ownIndex() ?? followed();
  };

  const active = createMemo(() => {
    const index = activeIndex();
    const point = index === null ? undefined : layout().points[index];
    if (index === null || !point) return undefined;
    return { index, x: point.x, y: point.y, value: point.value };
  });
  const shown = createMemo<ReturnType<typeof active>>((previous) => active() ?? previous);
  const isActive = () => active() !== undefined;
  const hoverX = createSpring(() => shown()?.x ?? 0, isActive);
  const hoverY = createSpring(() => shown()?.y ?? layout().baselineY, isActive);
  const hasDot = () => props.dot !== false && shown()?.y !== null && shown() !== undefined;
  const segment = createMemo(() => {
    const points = layout().points;
    const index = shown()?.index ?? 0;
    const from = points[Math.max(0, index - 1)]?.x ?? 0;
    const to = points[Math.min(points.length - 1, index + 1)]?.x ?? 0;
    return { x: from, width: Math.max(0, to - from) };
  });
  const segmentX = createSpring(() => segment().x, isActive, SOFT_SPRING);
  const segmentWidth = createSpring(() => segment().width, isActive, SOFT_SPRING);
  const endPoint = () => (props.endDot === true && !isActive() ? lastDefinedPoint(layout().points) : undefined);
  const focusBar = createMemo(() => {
    const point = shown();
    const current = layout();
    if (!isBar() || !point || point.y === null) return "";
    return sparklineBarSegment(
      point.x,
      sparklineBarWidth(current.band, BAR_GAP),
      point.y,
      current.baselineY,
      BAR_RADIUS,
    );
  });
  const inactiveOpacity = () => {
    if (!isActive()) return 1;
    if (isBar()) return BAR_INACTIVE_OPACITY;
    return highlights() ? LINE_INACTIVE_OPACITY : 1;
  };

  const ready = () => size().width > 0;
  const intro = createIntro(ready, ENTER_MS);
  const entering = () => animated() && intro();

  const tooltip = createMemo((): TooltipState => {
    const point = shown();
    const row = point === undefined ? undefined : props.data[point.index];
    return {
      visible: props.hoverValue === true && isActive() && point?.value !== null,
      x: hoverX(),
      y: 0,
      width: size().width,
      placement: "above",
      title: row === undefined ? "" : formatRowX(row),
      rows:
        point?.value === null || point === undefined
          ? []
          : [{ key: props.value, label: label(), color: color(), value: formatValue(point.value) }],
    };
  });

  const pick = (event: PointerEvent & { currentTarget: HTMLDivElement }) => {
    if (props.interactive === false) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const index = sparklineIndexAtX(event.clientX - bounds.left, {
      count: values().length,
      width: size().width,
      padding: padding(),
      kind: kind(),
    });
    choose(index);
  };

  const choose = (index: number | null) => {
    if (index === lastIndex) return;
    lastIndex = index;
    setOwnIndex(index);
    props.onHoverChange?.(index);
  };

  return (
    <figure class={["openbot-chart", "openbot-chart-sparkline", { "is-bar": isBar() }]}>
      <div
        ref={measure}
        class={["openbot-chart-plot", "openbot-chart-sparkline-plot", { "is-static": props.interactive === false }]}
        style={{
          width: props.width === undefined ? "100%" : `${props.width}px`,
          height: `${height()}px`,
          "--chart-sparkline-color": color(),
          "--chart-sparkline-inactive": String(inactiveOpacity()),
        }}
        role="img"
        aria-label={props.title}
        onPointerMove={pick}
        onPointerLeave={() => choose(null)}
      >
        <Show when={ready()}>
          <svg class="openbot-chart-svg" width={size().width} height={height()} aria-hidden="true">
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stop-color={color()} stop-opacity={AREA_OPACITY} />
                <stop offset="1" stop-color={color()} stop-opacity="0" />
              </linearGradient>
              <linearGradient id={`${id}-crosshair`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stop-color="var(--chart-crosshair)" stop-opacity="0" />
                <stop offset="0.5" stop-color="var(--chart-crosshair)" stop-opacity="1" />
                <stop offset="1" stop-color="var(--chart-crosshair)" stop-opacity="0" />
              </linearGradient>
              <clipPath id={`${id}-highlight`}>
                <rect x={segmentX()} y={-strokeWidth()} width={segmentWidth()} height={height() + strokeWidth() * 2} />
              </clipPath>
            </defs>
            <Show when={!isBar()}>
              <g
                class={[
                  "openbot-chart-sparkline-marks",
                  { "openbot-chart-sparkline-wipe": entering() && variant() === "area" },
                ]}
              >
                <Show when={variant() === "area"}>
                  <path class="openbot-chart-sparkline-area" d={paths().area} fill={`url(#${id}-fill)`} />
                </Show>
                <path
                  class={[
                    "openbot-chart-sparkline-line",
                    { "openbot-chart-sparkline-draw": entering() && variant() === "line" },
                  ]}
                  d={paths().line}
                  pathLength={1}
                  stroke={color()}
                  stroke-width={strokeWidth()}
                />
              </g>
              <Show when={highlights()}>
                <path
                  class={[
                    "openbot-chart-sparkline-line",
                    "openbot-chart-sparkline-highlight",
                    { "is-visible": isActive() },
                  ]}
                  d={paths().line}
                  stroke={color()}
                  stroke-width={strokeWidth()}
                  clip-path={`url(#${id}-highlight)`}
                />
              </Show>
            </Show>
            <Show when={isBar()}>
              <g
                class={["openbot-chart-sparkline-bars", { "openbot-chart-sparkline-grow": entering() }]}
                style={{ "transform-origin": `0 ${layout().baselineY}px` }}
              >
                <path class="openbot-chart-sparkline-marks" d={paths().bars} fill={color()} />
                <path
                  class={["openbot-chart-sparkline-focus", { "is-visible": isActive() }]}
                  d={focusBar()}
                  fill={color()}
                />
              </g>
            </Show>
            <Show when={endPoint()}>
              {(point) => (
                <circle
                  class={["openbot-chart-sparkline-dot", { "openbot-chart-end-intro": entering() }]}
                  cx={point().x}
                  cy={point().y ?? 0}
                  r={DOT_RADIUS}
                  fill={color()}
                />
              )}
            </Show>
            <g class={["openbot-chart-hover", { "is-visible": isActive() }]}>
              <Show when={crosshair() === "gradient"}>
                <rect x={hoverX() - 0.5} y="0" width="1" height={height()} fill={`url(#${id}-crosshair)`} />
              </Show>
              <Show when={crosshair() === "dashed" || crosshair() === "solid"}>
                <line
                  class={["openbot-chart-sparkline-crosshair", { "is-dashed": crosshair() === "dashed" }]}
                  x1={hoverX()}
                  x2={hoverX()}
                  y1={padding().top / 2}
                  y2={height() - padding().bottom / 2}
                />
              </Show>
              <Show when={hasDot()}>
                <circle class="openbot-chart-sparkline-dot" cx={hoverX()} cy={hoverY()} r={DOT_RADIUS} fill={color()} />
              </Show>
            </g>
          </svg>
          <Show when={props.hoverValue === true}>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartDataTable {...props} series={tableSeries()} />
    </figure>
  );
}
