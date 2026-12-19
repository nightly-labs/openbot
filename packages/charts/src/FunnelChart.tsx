import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, For, Show } from "solid-js";
import { formatValue as defaultFormatValue } from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createSpring } from "./chart-motion";
import {
  ariaFlag,
  ChartSkeleton,
  ChartTableFallback,
  ChartTooltip,
  plotStyle,
  sidePlacement,
  type TooltipRow,
  type TooltipState,
} from "./chart-parts";
import { createElementSize } from "./chart-size";
import type { ChartValueFormat } from "./chart-types";
import "./flow-charts.css";

const GAP = 4;
const SPREAD = 0.44;
const CURVE = 0.55;
const RING_SHRINK = 0.35;
const RING_MIN_OPACITY = 0.18;
const RING_OPACITY_RANGE = 0.65;
const HOVER_GROW = 0.12;
const STAGGER_MS = 120;
const LABEL_DELAY_MS = 250;
const DEFAULT_LAYERS = 3;
const HORIZONTAL_ASPECT = "2.2 / 1";
const VERTICAL_ASPECT = "1 / 1.8";

const percentFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });
const precisePercentFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

export type FunnelStage = Readonly<{
  label: string;
  value: number;
  displayValue?: string;
  color?: string;
}>;

export type FunnelOrientation = "horizontal" | "vertical";

export type FunnelEdges = "curved" | "straight";

export type FunnelLabelLayout = "spread" | "grouped";

export type FunnelConversion = "first" | "previous";

export type FunnelChartProps = Readonly<{
  data: readonly FunnelStage[];
  title: string;
  orientation?: FunnelOrientation;
  color?: string;
  layers?: number;
  edges?: FunnelEdges;
  labelLayout?: FunnelLabelLayout;
  conversion?: FunnelConversion;
  grid?: boolean;
  showValues?: boolean;
  showPercentage?: boolean;
  showLabels?: boolean;
  valueLabel?: string;
  height?: number;
  aspectRatio?: string;
  animate?: boolean;
  loading?: boolean;
  formatValue?: ChartValueFormat;
}>;

type Ring = Readonly<{ d: string; opacity: number }>;

type Segment = Readonly<{
  index: number;
  label: string;
  value: string;
  percent: string;
  color: string;
  box: JSX.CSSProperties;
  left: number;
  top: number;
  width: number;
  height: number;
  center: number;
  rings: readonly Ring[];
  enterStyle: JSX.CSSProperties;
  labelStyle: JSX.CSSProperties;
  centerX: number;
  centerY: number;
}>;

type Line = Readonly<{ x1: number; x2: number; y1: number; y2: number }>;

type Band = Readonly<{ x: number; y: number; width: number; height: number }>;

type Pointer = Readonly<{ x: number; y: number }>;

export function FunnelChart(props: FunnelChartProps) {
  const { t } = useText();
  const [size, measure] = createElementSize();
  const hover = createChartHover(() => ({ start: 0, end: props.data.length - 1 }));
  const [pointer, setPointer] = createSignal<Pointer | null>(null);
  const vertical = () => props.orientation === "vertical";
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const ready = () => size().width > 0 && size().height > 0 && props.data.length > 0;

  const segments = createMemo((): Segment[] => {
    const { width, height } = size();
    const stages = props.data;
    const count = stages.length;
    const first = Math.max(0, stages[0]?.value ?? 0);
    const isVertical = vertical();
    const straight = props.edges === "straight";
    const layers = Math.max(1, Math.round(props.layers ?? DEFAULT_LAYERS));
    const segWidth = isVertical ? width : (width - GAP * (count - 1)) / Math.max(1, count);
    const segHeight = isVertical ? (height - GAP * (count - 1)) / Math.max(1, count) : height;
    const share = (value: number) => (first > 0 ? Math.max(0, value) / first : 0);
    return stages.map((stage, index) => {
      const start = share(stage.value);
      const end = share(stages[Math.min(index + 1, count - 1)]?.value ?? 0);
      const left = isVertical ? 0 : (segWidth + GAP) * index;
      const top = isVertical ? (segHeight + GAP) * index : 0;
      const rings = Array.from({ length: layers }, (_, ring) => ({
        d: segmentPath(isVertical, start, end, segWidth, segHeight, 1 - (ring / layers) * RING_SHRINK, straight),
        opacity: RING_MIN_OPACITY + (layers === 1 ? 1 : ring / (layers - 1)) * RING_OPACITY_RANGE,
      }));
      const delay = index * STAGGER_MS;
      return {
        index,
        label: stage.label,
        value: stage.displayValue ?? formatValue(stage.value),
        percent: percentFormat.format(conversionShare(stages, index, props.conversion ?? "first")),
        color: stage.color ?? props.color ?? "var(--chart-1)",
        box: { left: `${left}px`, top: `${top}px`, width: `${segWidth}px`, height: `${segHeight}px` },
        left,
        top,
        width: segWidth,
        height: segHeight,
        center: isVertical ? segWidth / 2 : segHeight / 2,
        rings,
        enterStyle: { "animation-delay": `${delay}ms`, "transform-origin": isVertical ? "center top" : "left center" },
        labelStyle: { "animation-delay": `${delay + LABEL_DELAY_MS}ms` },
        centerX: left + segWidth / 2,
        centerY: top + segHeight / 2,
      };
    });
  });

  const bands = createMemo((): Band[] => {
    if (props.grid !== true) return [];
    return segments().flatMap((segment) =>
      segment.index % 2 === 0
        ? [{ x: segment.left, y: segment.top, width: segment.width, height: segment.height }]
        : [],
    );
  });

  const gridLines = createMemo((): Line[] => {
    if (props.grid !== true) return [];
    const { width, height } = size();
    return segments()
      .slice(1)
      .map((segment) => {
        if (vertical()) {
          const y = segment.top - GAP / 2;
          return { x1: 0, x2: width, y1: y, y2: y };
        }
        const x = segment.left - GAP / 2;
        return { x1: x, x2: x, y1: 0, y2: height };
      });
  });

  const activeIndex = () => hover.hover.index;
  const isActive = () => activeIndex() !== null;
  const isDimmed = (index: number) => isActive() && activeIndex() !== index;

  const anchor = createMemo((): Pointer | null => {
    const index = activeIndex();
    if (index === null) return null;
    const own = pointer();
    if (own) return own;
    const segment = segments()[index];
    return segment ? { x: segment.centerX, y: segment.centerY } : null;
  });
  const shownAnchor = createMemo<Pointer | null>((previous) => anchor() ?? previous ?? null);
  const shownIndex = createMemo<number | null>((previous) => activeIndex() ?? previous ?? null);
  const tooltipX = createSpring(() => shownAnchor()?.x ?? 0, isActive);
  const tooltipY = createSpring(() => shownAnchor()?.y ?? 0, isActive);

  const tooltip = createMemo((): TooltipState => {
    const index = shownIndex();
    const stage = index === null ? undefined : props.data[index];
    const segment = index === null ? undefined : segments()[index];
    const rows: TooltipRow[] = [];
    if (stage && segment && index !== null) {
      rows.push({
        key: "value",
        label: props.valueLabel ?? t("chart.flow.value"),
        color: segment.color,
        value: segment.value,
      });
      rows.push({
        key: "first",
        label: t("chart.funnel.ofFirst"),

        value: precisePercentFormat.format(conversionShare(props.data, index, "first")),
      });
      if (index > 0) {
        rows.push({
          key: "previous",
          label: t("chart.funnel.fromPrevious"),

          value: precisePercentFormat.format(conversionShare(props.data, index, "previous")),
        });
      }
    }
    return {
      visible: isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: size().width,
      placement: sidePlacement(tooltipX(), size().width),
      title: stage?.label ?? "",
      rows,
    };
  });

  const showValues = () => props.showValues !== false;
  const showPercentage = () => props.showPercentage !== false;
  const showLabels = () => props.showLabels !== false;
  const grows = () => props.animate !== false;

  return (
    <figure class="openbot-chart openbot-chart-funnel" aria-busy={ariaFlag(props.loading === true)}>
      <div
        ref={measure}
        class={["openbot-chart-plot openbot-chart-funnel-plot", { "is-vertical": vertical() }]}
        style={plotStyle({
          height: props.height,
          aspectRatio: props.aspectRatio ?? (vertical() ? VERTICAL_ASPECT : HORIZONTAL_ASPECT),
        })}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          setPointer({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
        }}
        onPointerLeave={() => {
          setPointer(null);
          hover.clear();
        }}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => {
          setPointer(null);
          hover.onKeyDown(event);
        }}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="bars-vertical" />}>
          <Show when={ready()}>
            <Show when={props.grid === true}>
              <svg class="openbot-chart-svg" width={size().width} height={size().height} aria-hidden="true">
                <For each={bands()} keyed={false}>
                  {(band) => (
                    <rect
                      class="openbot-chart-funnel-band"
                      x={band().x}
                      y={band().y}
                      width={band().width}
                      height={band().height}
                    />
                  )}
                </For>
              </svg>
            </Show>
            <For each={segments()} keyed={false}>
              {(segment) => (
                <div
                  class={[
                    "openbot-chart-funnel-segment",
                    { "is-dimmed": isDimmed(segment().index), "is-active": activeIndex() === segment().index },
                  ]}
                  style={segment().box}
                >
                  <div
                    class={["openbot-chart-funnel-shape", { "openbot-chart-funnel-enter": grows() }]}
                    style={segment().enterStyle}
                  >
                    <svg
                      class="openbot-chart-funnel-svg"
                      width={segment().width}
                      height={segment().height}
                      aria-hidden="true"
                    >
                      <For each={segment().rings} keyed={false}>
                        {(ring, ringIndex) => {
                          const scale = createSpring(
                            () =>
                              activeIndex() === segment().index
                                ? 1 + (ringIndex / Math.max(1, segment().rings.length - 1)) * HOVER_GROW
                                : 1,
                            () => true,
                            { stiffness: Math.max(60, 300 - ringIndex * 60), damping: Math.max(6, 24 - ringIndex * 3) },
                          );
                          return (
                            <path
                              d={ring().d}
                              fill={segment().color}
                              opacity={ring().opacity}
                              transform={ringTransform(vertical(), segment().center, scale())}
                            />
                          );
                        }}
                      </For>
                    </svg>
                  </div>
                </div>
              )}
            </For>
            <Show when={props.grid === true}>
              <svg class="openbot-chart-svg" width={size().width} height={size().height} aria-hidden="true">
                <For each={gridLines()} keyed={false}>
                  {(line) => (
                    <line class="openbot-chart-grid-line" x1={line().x1} x2={line().x2} y1={line().y1} y2={line().y2} />
                  )}
                </For>
              </svg>
            </Show>
            <For each={segments()} keyed={false}>
              {(segment) => (
                <div
                  class={["openbot-chart-funnel-cell", { "is-dimmed": isDimmed(segment().index) }]}
                  style={segment().box}
                  aria-hidden="true"
                  onPointerEnter={() => hover.select(segment().index, null)}
                  onPointerLeave={() => hover.clear()}
                >
                  <div
                    class={[
                      "openbot-chart-funnel-label",
                      props.labelLayout === "grouped" ? "is-grouped" : "is-spread",
                      { "openbot-chart-funnel-label-intro": grows() },
                    ]}
                    style={segment().labelStyle}
                  >
                    <span class="openbot-chart-funnel-slot is-value">
                      <Show when={showValues()}>
                        <span class="openbot-chart-funnel-value">{segment().value}</span>
                      </Show>
                    </span>
                    <span class="openbot-chart-funnel-slot is-percent">
                      <Show when={showPercentage()}>
                        <span class="openbot-chart-funnel-percent">{segment().percent}</span>
                      </Show>
                    </span>
                    <span class="openbot-chart-funnel-slot is-name">
                      <Show when={showLabels()}>
                        <span class="openbot-chart-funnel-name">{segment().label}</span>
                      </Show>
                    </span>
                  </div>
                </div>
              )}
            </For>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartTableFallback>
        <FunnelDataTable {...props} />
      </ChartTableFallback>
    </figure>
  );
}

function FunnelDataTable(props: FunnelChartProps) {
  const { t } = useText();
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  return (
    <div class="openbot-chart-sr-only">
      <table>
        <caption>{props.title}</caption>
        <thead>
          <tr>
            <th scope="col">{t("chart.funnel.stage")}</th>
            <th scope="col">{props.valueLabel ?? t("chart.flow.value")}</th>
            <th scope="col">{t("chart.funnel.ofFirst")}</th>
            <th scope="col">{t("chart.funnel.fromPrevious")}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.data} keyed={false}>
            {(stage, index) => (
              <tr>
                <th scope="row">{stage().label}</th>
                <td>{stage().displayValue ?? formatValue(stage().value)}</td>
                <td>{precisePercentFormat.format(conversionShare(props.data, index, "first"))}</td>
                <td>{precisePercentFormat.format(conversionShare(props.data, index, "previous"))}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

function conversionShare(stages: readonly FunnelStage[], index: number, base: FunnelConversion): number {
  const value = stages[index]?.value ?? 0;
  const reference = base === "first" ? stages[0]?.value : stages[Math.max(0, index - 1)]?.value;
  return reference !== undefined && reference > 0 ? value / reference : 0;
}

function ringTransform(vertical: boolean, center: number, scale: number): string {
  if (scale === 1) return "";
  return vertical
    ? `translate(${center} 0) scale(${scale} 1) translate(${-center} 0)`
    : `translate(0 ${center}) scale(1 ${scale}) translate(0 ${-center})`;
}

function segmentPath(
  vertical: boolean,
  start: number,
  end: number,
  width: number,
  height: number,
  layerScale: number,
  straight: boolean,
): string {
  if (vertical) {
    const middle = width / 2;
    const top = start * width * SPREAD * layerScale;
    const bottom = end * width * SPREAD * layerScale;
    if (straight) {
      return `M ${middle - top} 0 L ${middle - bottom} ${height} L ${middle + bottom} ${height} L ${middle + top} 0 Z`;
    }
    const control = height * CURVE;
    return [
      `M ${middle - top} 0`,
      `C ${middle - top} ${control}, ${middle - bottom} ${height - control}, ${middle - bottom} ${height}`,
      `L ${middle + bottom} ${height}`,
      `C ${middle + bottom} ${height - control}, ${middle + top} ${control}, ${middle + top} 0`,
      "Z",
    ].join(" ");
  }
  const middle = height / 2;
  const left = start * height * SPREAD * layerScale;
  const right = end * height * SPREAD * layerScale;
  if (straight) {
    return `M 0 ${middle - left} L ${width} ${middle - right} L ${width} ${middle + right} L 0 ${middle + left} Z`;
  }
  const control = width * CURVE;
  return [
    `M 0 ${middle - left}`,
    `C ${control} ${middle - left}, ${width - control} ${middle - right}, ${width} ${middle - right}`,
    `L ${width} ${middle + right}`,
    `C ${width - control} ${middle + right}, ${control} ${middle + left}, 0 ${middle + left}`,
    "Z",
  ].join(" ");
}
