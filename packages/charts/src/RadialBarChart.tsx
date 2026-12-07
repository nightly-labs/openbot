import { useText } from "@openbot/ui/text";
import { scaleRadial } from "d3-scale";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { axisValueFormat, formatValue as defaultFormatValue } from "./chart-format";
import { createEnterClock, REVEAL_EASE, tweenAt } from "./chart-motion";
import {
  ariaFlag,
  ChartDataTable,
  ChartHeader,
  ChartSkeleton,
  ChartTooltip,
  createRowTitle,
  plotStyle,
  showLegend,
  type TooltipRow,
} from "./chart-parts";
import { estimateLabelWidth } from "./chart-scales";
import { createSeriesState, type ShownSeries } from "./chart-series";
import { createElementSize } from "./chart-size";
import type { ChartFrameProps } from "./chart-types";
import { RadialCenter } from "./radial-center";
import {
  angleFraction,
  arcBounds,
  arcPath,
  circlePath,
  degreesToRadians,
  fitArc,
  isFullTurn,
  OUT_EASE,
  outwardTransform,
  type Point,
  pointerAngle,
  polar,
  RISE_EASE,
} from "./radial-geometry";
import { createRadialHover, createRadialTooltip, type RadialTooltipTarget } from "./radial-hover";
import { cellAmount } from "./radial-rows";
import "./radial-charts.css";

export type RadialBarVariant = "bars" | "rings";

export type RadialBarChartProps = Omit<ChartFrameProps, "aspectRatio" | "syncId"> &
  Readonly<{
    variant?: RadialBarVariant;
    maxValue?: number;
    startAngle?: number;
    endAngle?: number;
    innerRadius?: number;
    cornerRadius?: number | "round";
    ringGap?: number;
    centerLabel?: string;
  }>;

type RadialSegment = Readonly<{
  key: string;
  row: number;
  series: string;
  color: string;
  d: string;
}>;

type RadialLabel = Readonly<{ key: string; row: number; text: string; transform: string }>;

type RadialFrame = Readonly<{
  width: number;
  height: number;
  cx: number;
  cy: number;
  inner: number;
  outer: number;
}>;

type RingBand = Readonly<{ inner: number; outer: number; gap: number }>;

const DEFAULT_HEIGHT = 340;
const BAR_LABEL_ROOM = 30;
const RING_LABEL_ROOM = 8;
const BAR_INNER = 0.49;
const RING_INNER = 0.35;
const BIN_PAD = 0.18;
const RING_GAP = 0.3;
const CATEGORY_OFFSET = 8;
const CATEGORY_GAP = 10;
const RING_LABEL_OFFSET = 8;
const HORIZONTAL_LABEL = 0.7;
const VALUE_TICKS = 3;
const CENTER_INSET = 16;
const MIN_CENTER = 48;
const MIN_SWEEP = 0.001;
const RISE_SPREAD = 600;
const RISE_DURATION = 600;
const TRACK_STAGGER = 80;
const TRACK_DURATION = 500;
const SWEEP_DELAY = 600;
const SWEEP_STAGGER = 100;
const SWEEP_DURATION = 1100;

export function RadialBarChart(props: RadialBarChartProps) {
  const { t } = useText();
  const [size, measure] = createElementSize();
  const series = createSeriesState(() => props.series);
  const rowTitle = createRowTitle(props);
  const format = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const animate = () => props.animate !== false;
  const variant = () => props.variant ?? "bars";
  const start = () => degreesToRadians(props.startAngle ?? 0);
  const end = () => degreesToRadians(props.endAngle ?? (variant() === "rings" ? 270 : 360));
  const span = () => end() - start();

  const amounts = createMemo(() =>
    props.data.map((row) => series.visible().map((entry) => cellAmount(row[entry.key]))),
  );
  const totals = createMemo(() => amounts().map((values) => values.reduce((sum, value) => sum + value, 0)));
  const grandTotal = createMemo(() => totals().reduce((sum, value) => sum + value, 0));
  const maximum = () => props.maxValue ?? Math.max(0, ...totals());

  const frame = createMemo((): RadialFrame => {
    const { width, height } = size();
    const room = variant() === "bars" ? BAR_LABEL_ROOM : RING_LABEL_ROOM;
    const innerShare = props.innerRadius ?? (variant() === "bars" ? BAR_INNER : RING_INNER);
    const fit = fitArc(
      Math.max(0, width - room * 2),
      Math.max(0, height - room * 2),
      arcBounds(start(), end(), innerShare),
      1,
    );
    return {
      width,
      height,
      cx: fit.cx + room,
      cy: fit.cy + room,
      inner: fit.radius * innerShare,
      outer: fit.radius,
    };
  });

  const ready = () => size().width > 0 && props.loading !== true;
  const elapsed = createEnterClock(
    ready,
    () => Math.max(RISE_SPREAD + RISE_DURATION, SWEEP_DELAY + SWEEP_STAGGER * props.data.length + SWEEP_DURATION),
    animate,
  );

  const binAngle = () => span() / Math.max(1, props.data.length);
  const valueScale = createMemo(() =>
    scaleRadial()
      .domain([0, maximum() || 1])
      .range([frame().inner, frame().outer])
      .nice(VALUE_TICKS),
  );

  const ringBands = createMemo((): RingBand[] => {
    const view = frame();
    const step = (view.outer - view.inner) / Math.max(1, props.data.length);
    const gap = step * (props.ringGap ?? RING_GAP);
    return props.data.map((_, index) => {
      const inner = view.inner + index * step + gap / 2;
      return { inner, outer: inner + step - gap, gap };
    });
  });

  const ringCorner = (band: RingBand) => {
    if (props.cornerRadius === "round") return (band.outer - band.inner) / 2;
    return props.cornerRadius ?? 0;
  };

  const barSegments = createMemo((): RadialSegment[] => {
    const scale = valueScale();
    const shown = series.visible();
    const count = Math.max(1, props.data.length);
    return amounts().flatMap((values, row) => {
      const rise = tweenAt(elapsed(), (row / count) * RISE_SPREAD, RISE_DURATION, RISE_EASE);
      const from = start() + row * binAngle();
      let stacked = 0;
      return values.flatMap((value, slot) => {
        const entry = shown[slot];
        if (!entry || value <= 0) return [];
        const base = stacked;
        stacked += value;
        return [
          {
            key: `${row}-${entry.key}`,
            row,
            series: entry.key,
            color: entry.color,
            d: arcPath({
              inner: scale(base * rise),
              outer: scale(stacked * rise),
              start: from,
              end: from + binAngle(),
              pad: Math.abs(binAngle()) * BIN_PAD,
              padRadius: frame().inner,
              corner: typeof props.cornerRadius === "number" ? props.cornerRadius : 0,
            }),
          },
        ];
      });
    });
  });

  const ringSegments = createMemo((): RadialSegment[] => {
    const shown = series.visible();
    const limit = maximum() || 1;
    return amounts().flatMap((values, row) => {
      const band = ringBands()[row];
      if (!band) return [];
      const sweep = tweenAt(elapsed(), SWEEP_DELAY + SWEEP_STAGGER * row, SWEEP_DURATION, REVEAL_EASE);
      let stacked = 0;
      return values.flatMap((value, slot) => {
        const entry = shown[slot];
        if (!entry || value <= 0) return [];
        const from = start() + (span() * stacked * sweep) / limit;
        stacked += value;
        const to = start() + (span() * stacked * sweep) / limit;
        if (Math.abs(to - from) < MIN_SWEEP) return [];
        return [
          {
            key: `${row}-${entry.key}`,
            row,
            series: entry.key,
            color: entry.color,
            d: arcPath({ inner: band.inner, outer: band.outer, start: from, end: to, corner: ringCorner(band) }),
          },
        ];
      });
    });
  });

  const ringTracks = createMemo(() =>
    ringBands().map((band, row) => ({
      row,
      d: arcPath({ inner: band.inner, outer: band.outer, start: start(), end: end(), corner: ringCorner(band) }),
      growth: tweenAt(elapsed(), TRACK_STAGGER * row, TRACK_DURATION, OUT_EASE),
    })),
  );

  const gridRings = createMemo(() => {
    const scale = valueScale();
    const ticks = scale.ticks(VALUE_TICKS).filter((tick) => tick > 0);
    const tickFormat = axisValueFormat(ticks);
    const labelAngle = start();
    const backward: Point = { x: -Math.cos(labelAngle), y: -Math.sin(labelAngle) };
    return ticks.map((tick) => {
      const radius = scale(tick);
      const at = polar(labelAngle, radius);
      return {
        key: `${tick}`,
        d: circlePath(radius, start(), end()),
        text: tickFormat(tick),
        transform: outwardTransform(frame().cx + at.x + backward.x * 4, frame().cy + at.y, backward),
      };
    });
  });

  const categoryLabels = createMemo((): RadialLabel[] => {
    const view = frame();
    const count = props.data.length;
    if (count === 0) return [];
    const titles = props.data.map((row) => rowTitle(row));
    const radius = view.outer + CATEGORY_OFFSET;
    const room = Math.abs(binAngle()) * radius;
    const every = Math.max(1, Math.ceil((estimateLabelWidth(titles) + CATEGORY_GAP) / Math.max(1, room)));
    return titles.flatMap((text, row) => {
      if (row % every !== 0) return [];
      const mid = start() + (row + 0.5) * binAngle();
      const at = polar(mid, radius);
      return [
        {
          key: `${row}`,
          row,
          text,
          transform: outwardTransform(view.cx + at.x, view.cy + at.y, polar(mid, 1)),
        },
      ];
    });
  });

  const ringLabels = createMemo((): RadialLabel[] => {
    const view = frame();
    const backward: Point = { x: -Math.cos(start()), y: -Math.sin(start()) };
    if (Math.abs(backward.x) < HORIZONTAL_LABEL || isFullTurn(start(), end())) return [];
    return ringBands().map((band, row) => {
      const at = polar(start(), (band.inner + band.outer) / 2);
      const source = props.data[row];
      return {
        key: `${row}`,
        row,
        text: source ? rowTitle(source) : "",
        transform: outwardTransform(
          view.cx + at.x + backward.x * RING_LABEL_OFFSET,
          view.cy + at.y + backward.y * RING_LABEL_OFFSET,
          backward,
        ),
      };
    });
  });

  const axisLabels = createMemo(() => (variant() === "bars" ? categoryLabels() : ringLabels()));

  const hover = createRadialHover(() => props.data.length);

  const hitRow = (x: number, y: number): number | null => {
    const view = frame();
    const dx = x - view.cx;
    const dy = y - view.cy;
    const distance = Math.hypot(dx, dy);
    if (variant() === "rings") {
      const index = ringBands().findIndex(
        (band) => distance >= band.inner - band.gap / 2 && distance <= band.outer + band.gap / 2,
      );
      return index < 0 ? null : index;
    }
    if (distance < view.inner * 0.8 || distance > view.outer + BAR_LABEL_ROOM) return null;
    const fraction = angleFraction(pointerAngle(dx, dy), start(), end());
    if (fraction === null) return null;
    return Math.min(props.data.length - 1, Math.floor(fraction * props.data.length));
  };

  const anchorFor = (row: number): Point => {
    const view = frame();
    if (variant() === "rings") {
      const band = ringBands()[row];
      const reach = (span() * (totals()[row] ?? 0)) / (maximum() || 1);
      const at = polar(start() + reach, band ? (band.inner + band.outer) / 2 : view.outer);
      return { x: view.cx + at.x, y: view.cy + at.y };
    }
    const at = polar(start() + (row + 0.5) * binAngle(), valueScale()(totals()[row] ?? 0));
    return { x: view.cx + at.x, y: view.cy + at.y };
  };

  const tooltipTarget = (): RadialTooltipTarget | null => {
    const row = hover.own();
    if (row === null) return null;
    const source = props.data[row];
    if (!source) return null;
    const values = amounts()[row] ?? [];
    const anchor = hover.pointer() ?? anchorFor(row);
    return {
      title: rowTitle(source),
      x: anchor.x,
      y: anchor.y,
      rows: series.visible().map(
        (entry: ShownSeries, slot): TooltipRow => ({
          key: entry.key,
          label: entry.label,
          color: entry.color,
          value: format(values[slot] ?? 0),
        }),
      ),
    };
  };
  const tooltip = createRadialTooltip(tooltipTarget, frame, animate);

  const isFaded = (row: number) => hover.active() !== null && hover.active() !== row;
  const segmentClass = (segment: RadialSegment) => [
    "openbot-chart-radial-segment",
    { "is-faded": isFaded(segment.row), "is-dimmed": series.isDimmed(segment.series) },
  ];

  const centerValue = () => {
    const row = hover.active();
    return format(row === null ? grandTotal() : (totals()[row] ?? 0));
  };
  const centerLabel = () => {
    const row = hover.active();
    const source = row === null ? undefined : props.data[row];
    return source ? rowTitle(source) : (props.centerLabel ?? t("chart.radial.total"));
  };
  const centerSize = () => frame().inner * 2 - CENTER_INSET;

  return (
    <figure class="openbot-chart openbot-chart-radial" aria-busy={ariaFlag(props.loading === true)}>
      <ChartHeader legend={showLegend(props)} series={series} />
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
          hover.point(hitRow(x, y), { x, y });
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.keyDown(event)}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="ring" />}>
          <Show when={frame().outer > frame().inner}>
            <svg class="openbot-chart-svg" width={frame().width} height={frame().height} aria-hidden="true">
              <g transform={`translate(${frame().cx},${frame().cy})`}>
                <Switch>
                  <Match when={variant() === "bars"}>
                    <Show when={props.valueAxis !== false}>
                      <For each={gridRings()} keyed={false}>
                        {(ring) => <path class="openbot-chart-radial-grid" d={ring().d} />}
                      </For>
                    </Show>
                    <For each={barSegments()} keyed={false}>
                      {(segment) => <path class={segmentClass(segment())} d={segment().d} fill={segment().color} />}
                    </For>
                  </Match>
                  <Match when={variant() === "rings"}>
                    <For each={ringTracks()} keyed={false}>
                      {(track) => (
                        <path
                          class={[
                            "openbot-chart-radial-track openbot-chart-radial-ring",
                            { "is-faded": isFaded(track().row) },
                          ]}
                          d={track().d}
                          transform={`scale(${track().growth})`}
                        />
                      )}
                    </For>
                    <For each={ringSegments()} keyed={false}>
                      {(segment) => <path class={segmentClass(segment())} d={segment().d} fill={segment().color} />}
                    </For>
                  </Match>
                </Switch>
              </g>
            </svg>
            <div class="openbot-chart-labels" aria-hidden="true">
              <Show when={variant() === "bars" && props.valueAxis !== false}>
                <For each={gridRings()} keyed={false}>
                  {(ring) => (
                    <span class="openbot-chart-radial-label" style={{ transform: ring().transform }}>
                      {ring().text}
                    </span>
                  )}
                </For>
              </Show>
              <For each={axisLabels()} keyed={false}>
                {(label) => (
                  <span
                    class={[
                      "openbot-chart-radial-label",
                      { "is-active": hover.active() === label().row, "is-faded": isFaded(label().row) },
                    ]}
                    style={{ transform: label().transform }}
                  >
                    {label().text}
                  </span>
                )}
              </For>
              <Show when={centerSize() >= MIN_CENTER}>
                <RadialCenter
                  x={frame().cx}
                  y={frame().cy}
                  width={centerSize()}
                  value={centerValue()}
                  label={centerLabel()}
                />
              </Show>
            </div>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartDataTable {...props} />
    </figure>
  );
}
