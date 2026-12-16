import { useText } from "@openbot/ui/text";
import { createMemo, For, Show } from "solid-js";
import { formatValue as defaultFormatValue } from "./chart-format";
import { ChartLegendList, type LegendListItem } from "./chart-legend-list";
import { createEnterClock, createSpring, REVEAL_EASE, type SpringPhysics, tweenAt } from "./chart-motion";
import { ariaFlag, ChartDataTable, ChartSkeleton, ChartTooltip, plotStyle } from "./chart-parts";
import { createElementSize } from "./chart-size";
import type { ChartRow, ChartSeries, ChartValueFormat } from "./chart-types";
import { RadialCenter } from "./radial-center";
import {
  angleFraction,
  arcBounds,
  arcPath,
  clamp01,
  degreesToRadians,
  fitArc,
  OUT_EASE,
  pointerAngle,
  polar,
} from "./radial-geometry";
import { createRadialHover, createRadialTooltip, formatShare, type RadialTooltipTarget } from "./radial-hover";
import { type ChartColorMap, cellAmount, cellLabel, entityColor } from "./radial-rows";
import "./radial-charts.css";

export type RingChartProps = Readonly<{
  data: readonly ChartRow[];
  label: string;
  value: string;
  max?: string;
  maxValue?: number;
  title: string;
  labelHeader?: string;
  valueLabel?: string;
  maxLabel?: string;
  colors?: ChartColorMap;
  centerLabel?: string;
  legend?: boolean;
  height?: number;
  animate?: boolean;
  loading?: boolean;
  formatValue?: ChartValueFormat;
  startAngle?: number;
  endAngle?: number;
  strokeWidth?: number;
  ringGap?: number;
}>;

type RingEntry = Readonly<{
  key: string;
  index: number;
  label: string;
  amount: number;
  limit: number;
  progress: number;
  color: string;
}>;

type RingBand = Readonly<{ inner: number; outer: number }>;

type RingFrame = Readonly<{
  width: number;
  height: number;
  cx: number;
  cy: number;
  base: number;
  gap: number;
  bands: readonly RingBand[];
}>;

const DEFAULT_HEIGHT = 280;
const PADDING = 8;
const STROKE = 12;
const GAP = 6;
const MAX_RING_SHARE = 0.6;
const CENTER_ROOM = 0.3;
const CENTER_INSET = 16;
const MIN_CENTER = 40;
const MIN_SWEEP = 0.001;
const TRACK_STAGGER = 80;
const TRACK_DURATION = 500;
const SWEEP_DELAY = 600;
const SWEEP_STAGGER = 100;
const SWEEP_DURATION = 1100;
const ACTIVE_SCALE = 1.03;
const PUSHED_SCALE = 1.02;
const RING_SPRING: SpringPhysics = { stiffness: 400, damping: 25 };

export function RingChart(props: RingChartProps) {
  const { t } = useText();
  const [size, measure] = createElementSize();
  const format = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const animate = () => props.animate !== false;
  const start = () => degreesToRadians(props.startAngle ?? -90);
  const end = () => degreesToRadians(props.endAngle ?? 270);

  const rings = createMemo((): RingEntry[] => {
    const amounts = props.data.map((row) => cellAmount(row[props.value]));
    const fallbackLimit = props.maxValue ?? Math.max(0, ...amounts);
    return props.data.map((row, index) => {
      const label = cellLabel(row[props.label]);
      const amount = amounts[index] ?? 0;
      const limit = props.max === undefined ? fallbackLimit : cellAmount(row[props.max]);
      return {
        key: `${index}`,
        index,
        label,
        amount,
        limit,
        progress: limit > 0 ? clamp01(amount / limit) : 0,
        color: entityColor(label, index, props.colors),
      };
    });
  });
  const total = createMemo(() => rings().reduce((sum, ring) => sum + ring.amount, 0));

  const frame = createMemo((): RingFrame => {
    const { width, height } = size();
    const fit = fitArc(
      Math.max(0, width - PADDING * 2),
      Math.max(0, height - PADDING * 2),
      arcBounds(start(), end(), CENTER_ROOM),
      1,
    );
    const available = fit.radius;
    const count = rings().length;
    const stroke = props.strokeWidth ?? STROKE;
    const gap = props.ringGap ?? GAP;
    const needed = count * stroke + Math.max(0, count - 1) * gap;
    const shrink = needed > available * MAX_RING_SHARE && needed > 0 ? (available * MAX_RING_SHARE) / needed : 1;
    const base = available - needed * shrink;
    return {
      width,
      height,
      cx: fit.cx + PADDING,
      cy: fit.cy + PADDING,
      base,
      gap: gap * shrink,
      bands: rings().map((_, index) => {
        const inner = base + index * (stroke + gap) * shrink;
        return { inner, outer: inner + stroke * shrink };
      }),
    };
  });

  const ready = () => size().width > 0 && props.loading !== true;
  const elapsed = createEnterClock(
    ready,
    () => SWEEP_DELAY + SWEEP_STAGGER * props.data.length + SWEEP_DURATION,
    animate,
  );
  const trackGrowth = (index: number) => tweenAt(elapsed(), TRACK_STAGGER * index, TRACK_DURATION, OUT_EASE);
  const sweep = (index: number) => tweenAt(elapsed(), SWEEP_DELAY + SWEEP_STAGGER * index, SWEEP_DURATION, REVEAL_EASE);

  const hover = createRadialHover(() => rings().length);
  const activeRing = () => {
    const index = hover.active();
    return index === null ? undefined : rings()[index];
  };

  const hitRing = (x: number, y: number): number | null => {
    const view = frame();
    const dx = x - view.cx;
    const dy = y - view.cy;
    const distance = Math.hypot(dx, dy);
    if (angleFraction(pointerAngle(dx, dy), start(), end()) === null) return null;
    const index = view.bands.findIndex(
      (band) => distance >= band.inner - view.gap / 2 && distance <= band.outer + view.gap / 2,
    );
    return index < 0 ? null : index;
  };

  const tooltipTarget = (): RadialTooltipTarget | null => {
    const index = hover.own();
    if (index === null) return null;
    const ring = rings()[index];
    const band = frame().bands[index];
    if (!ring || !band) return null;
    const view = frame();
    const tip = polar(start() + (end() - start()) * ring.progress, (band.inner + band.outer) / 2);
    const anchor = hover.pointer() ?? { x: view.cx + tip.x, y: view.cy + tip.y };
    return {
      title: ring.label,
      x: anchor.x,
      y: anchor.y,
      rows: [
        { key: "value", label: props.valueLabel ?? props.value, color: ring.color, value: format(ring.amount) },
        {
          key: "limit",
          label: props.maxLabel ?? t("chart.ring.limit"),

          value: format(ring.limit),
        },
      ],
    };
  };
  const tooltip = createRadialTooltip(tooltipTarget, frame, animate);

  const centerValue = () => format(activeRing()?.amount ?? total());
  const centerLabel = () => activeRing()?.label ?? props.centerLabel ?? t("chart.radial.total");
  const centerSize = () => frame().base * 2 - CENTER_INSET;

  const legendItems = createMemo((): LegendListItem[] =>
    rings().map((ring) => ({
      key: ring.key,
      label: ring.label,
      color: ring.color,
      value: format(ring.amount),
      share: formatShare(ring.progress),
      progress: ring.progress,
    })),
  );

  const tableSeries = (): ChartSeries[] => {
    const valueColumn = { key: props.value, label: props.valueLabel ?? props.value };
    if (props.max === undefined) return [valueColumn];
    return [valueColumn, { key: props.max, label: props.maxLabel ?? t("chart.ring.limit") }];
  };

  return (
    <figure class="openbot-chart openbot-chart-radial" aria-busy={ariaFlag(props.loading === true)}>
      <div class="openbot-chart-radial-body">
        <div
          ref={measure}
          class="openbot-chart-plot"
          style={plotStyle({ height: props.height ?? DEFAULT_HEIGHT })}
          role="img"
          aria-label={props.title}
          tabindex="0"
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            const x = event.clientX - bounds.left;
            const y = event.clientY - bounds.top;
            hover.point(hitRing(x, y), { x, y });
          }}
          onPointerLeave={() => hover.clear()}
          onBlur={() => hover.clear()}
          onKeyDown={(event) => hover.keyDown(event)}
        >
          <Show when={props.loading !== true} fallback={<ChartSkeleton kind="ring" />}>
            <Show when={frame().base > 0}>
              <svg class="openbot-chart-svg" width={frame().width} height={frame().height} aria-hidden="true">
                <g transform={`translate(${frame().cx},${frame().cy})`}>
                  <For each={rings()} keyed={false}>
                    {(ring, index) => (
                      <RingMark
                        ring={ring()}
                        band={frame().bands[index] ?? { inner: 0, outer: 0 }}
                        start={start()}
                        end={end()}
                        growth={trackGrowth(index)}
                        sweep={sweep(index)}
                        active={hover.active()}
                        animate={animate()}
                      />
                    )}
                  </For>
                </g>
              </svg>
              <Show when={centerSize() >= MIN_CENTER}>
                <div class="openbot-chart-labels" aria-hidden="true">
                  <RadialCenter
                    x={frame().cx}
                    y={frame().cy}
                    width={centerSize()}
                    value={centerValue()}
                    label={centerLabel()}
                  />
                </div>
              </Show>
              <ChartTooltip state={tooltip()} />
            </Show>
          </Show>
        </div>
        <Show when={(props.legend ?? true) && props.loading !== true}>
          <ChartLegendList
            items={legendItems()}
            active={hover.active()}
            onActive={hover.link}
            maxHeight={props.height}
          />
        </Show>
      </div>
      <ChartDataTable
        data={props.data}
        x={props.label}
        xLabel={props.labelHeader ?? props.label}
        series={tableSeries()}
        title={props.title}
        formatValue={format}
      />
    </figure>
  );
}

function RingMark(props: {
  ring: RingEntry;
  band: RingBand;
  start: number;
  end: number;
  growth: number;
  sweep: number;
  active: number | null;
  animate: boolean;
}) {
  const targetScale = () => {
    if (props.active === null) return 1;
    if (props.active === props.ring.index) return ACTIVE_SCALE;
    return props.ring.index > props.active ? PUSHED_SCALE : 1;
  };
  const scale = createSpring(targetScale, () => props.animate, RING_SPRING);
  const corner = () => (props.band.outer - props.band.inner) / 2;
  const track = () =>
    arcPath({ inner: props.band.inner, outer: props.band.outer, start: props.start, end: props.end, corner: corner() });
  const progress = () => {
    const span = (props.end - props.start) * props.ring.progress * props.sweep;
    if (Math.abs(span) < MIN_SWEEP) return "";
    return arcPath({
      inner: props.band.inner,
      outer: props.band.outer,
      start: props.start,
      end: props.start + span,
      corner: corner(),
    });
  };
  return (
    <g
      class={["openbot-chart-ring", { "is-faded": props.active !== null && props.active !== props.ring.index }]}
      transform={`scale(${scale()})`}
    >
      <path class="openbot-chart-ring-track" d={track()} transform={`scale(${props.growth})`} />
      <path d={progress()} fill={props.ring.color} />
    </g>
  );
}
