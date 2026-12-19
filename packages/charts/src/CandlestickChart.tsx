import { useText } from "@openbot/ui/text";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { axisValueFormat, formatValue as defaultFormatValue, numericCell } from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createIntro, createMorph, createSpring, lerp } from "./chart-motion";
import {
  ariaFlag,
  ChartDataTable,
  ChartHeader,
  ChartSkeleton,
  ChartTooltip,
  createRowTitle,
  FadeMask,
  plotStyle,
  sidePlacement,
  type TooltipPlacement,
  type TooltipRow,
  type TooltipState,
  xLabelTransform,
} from "./chart-parts";
import { buildValueAxis, buildXAxis, estimateLabelWidth, nearestIndex, xCell } from "./chart-scales";
import { createSeriesState } from "./chart-series";
import { createElementSize } from "./chart-size";
import { createChartSync, xKey } from "./chart-sync";
import { DateTicker } from "./chart-ticker";
import type { ChartRow, ChartValueFormat, ChartXFormat } from "./chart-types";
import "./candlestick.css";

const MARGIN_TOP = 12;
const MARGIN_RIGHT = 16;
const MARGIN_BOTTOM = 32;
const BARE_MARGIN = 8;
const LABEL_GAP = 12;
const X_LABEL_OFFSET = 10;
const LABEL_CLEAR_GAP = 16;
const GRID_FADE = 0.04;
const DOMAIN_PADDING = 0.05;
const DEFAULT_CANDLE_GAP = 0.2;
const WICK_WIDTH = 1.5;
const VOLUME_SHARE = 0.18;
const VOLUME_GAP = 0.04;
const REVEAL_MS = 1100;
const STAGGER_SHARE = 0.6;
const GROW_MS = 800;
const UP = "up";
const DOWN = "down";

export type CandlestickLabels = Readonly<{
  open?: string;
  high?: string;
  low?: string;
  close?: string;
  volume?: string;
  up?: string;
  down?: string;
}>;

export type CandlestickChartProps = Readonly<{
  data: readonly ChartRow[];
  x: string;
  xLabel?: string;
  title: string;
  open?: string;
  high?: string;
  low?: string;
  close?: string;
  volume?: string;
  labels?: CandlestickLabels;
  height?: number;
  aspectRatio?: string;
  legend?: boolean;
  animate?: boolean;
  loading?: boolean;
  valueAxis?: boolean;
  syncId?: string;
  upColor?: string;
  downColor?: string;
  candleGap?: number;
  formatValue?: ChartValueFormat;
  formatVolume?: ChartValueFormat;
  formatX?: ChartXFormat;
}>;

type Ohlc = Readonly<{ open: number; high: number; low: number; close: number; volume: number | null }>;

type Candle = Readonly<{
  index: number;
  x: number;
  up: boolean;
  wickTop: number;
  wickBottom: number;
  bodyTop: number;
  bodyBottom: number;
  volumeTop: number | null;
}>;

type ActiveCandle = Readonly<{
  index: number;
  x: number;
  y: number;
  placement: TooltipPlacement;
  title: string;
  rows: readonly TooltipRow[];
}>;

export function CandlestickChart(props: CandlestickChartProps) {
  const { t } = useText();
  const id = createUniqueId();
  const [size, measure] = createElementSize();
  const keys = () => ({
    open: props.open ?? "open",
    high: props.high ?? "high",
    low: props.low ?? "low",
    close: props.close ?? "close",
  });
  const text = () => ({
    open: props.labels?.open ?? t("chart.candle.open"),
    high: props.labels?.high ?? t("chart.candle.high"),
    low: props.labels?.low ?? t("chart.candle.low"),
    close: props.labels?.close ?? t("chart.candle.close"),
    volume: props.labels?.volume ?? t("chart.candle.volume"),
    up: props.labels?.up ?? t("chart.candle.up"),
    down: props.labels?.down ?? t("chart.candle.down"),
  });
  const upColor = () => props.upColor ?? "var(--chart-candle-up)";
  const downColor = () => props.downColor ?? "var(--chart-candle-down)";
  const directions = createSeriesState(() => [
    { key: UP, label: text().up, color: upColor() },
    { key: DOWN, label: text().down, color: downColor() },
  ]);
  const colorOf = (up: boolean) => (up ? upColor() : downColor());
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const formatVolume = (value: number) => (props.formatVolume ?? axisValueFormat([value]))(value);
  const formatRowX = createRowTitle(props);
  const showValueAxis = () => props.valueAxis !== false;
  const hasVolume = () => props.volume !== undefined;

  const prices = createMemo(() =>
    props.data.map((row): Ohlc | null => {
      const key = keys();
      const open = numericCell(row[key.open]);
      const high = numericCell(row[key.high]);
      const low = numericCell(row[key.low]);
      const close = numericCell(row[key.close]);
      if (open === null || high === null || low === null || close === null) return null;
      const volume = props.volume === undefined ? null : numericCell(row[props.volume]);
      return { open, high, low, close, volume };
    }),
  );
  const range = () => ({ start: 0, end: props.data.length - 1 });
  const hover = createChartHover(range);

  const layout = createMemo(() => {
    const { width, height } = size();
    const plotHeight = Math.max(0, height - MARGIN_TOP - MARGIN_BOTTOM);
    const bottom = MARGIN_TOP + plotHeight;
    const priceBottom = hasVolume() ? bottom - plotHeight * (VOLUME_SHARE + VOLUME_GAP) : bottom;
    const defined = prices().filter((price): price is Ohlc => price !== null);
    const low = Math.min(...defined.map((price) => price.low));
    const high = Math.max(...defined.map((price) => price.high));
    const pad = defined.length === 0 ? 1 : (high - low) * DOMAIN_PADDING || 1;
    const valueAxis = buildValueAxis(
      defined.length === 0 ? [] : [low - pad, high + pad],
      [priceBottom, MARGIN_TOP],
      false,
    );
    const tickLabel = axisValueFormat(valueAxis.ticks);
    const yTicks = showValueAxis()
      ? valueAxis.ticks.map((value) => ({ position: valueAxis.scale(value), label: tickLabel(value) }))
      : [];
    const left = showValueAxis()
      ? Math.ceil(estimateLabelWidth(yTicks.map((tick) => tick.label))) + LABEL_GAP
      : BARE_MARGIN;
    const plotWidth = Math.max(0, width - left - MARGIN_RIGHT);
    const slot = props.data.length > 0 ? plotWidth / props.data.length : 0;
    const xAxis = buildXAxis(props.data, props.x, Math.max(0, plotWidth - slot), props.formatX);
    const offset = left + slot / 2;
    const volumes = defined.flatMap((price) => (price.volume === null ? [] : [price.volume]));
    const volumeMax = Math.max(0, ...volumes);
    const volumeHeight = plotHeight * VOLUME_SHARE;
    return {
      width,
      height,
      left,
      plotWidth,
      bottom,
      slot,
      price: valueAxis.scale,
      yTicks,
      volumeY: (volume: number) => (volumeMax > 0 ? bottom - (volume / volumeMax) * volumeHeight : bottom),
      xs: xAxis.positions.map((position) => position + offset),
      xTicks: xAxis.ticks.map((tick) => ({ position: tick.position + offset, label: tick.label })),
    };
  });

  const candleWidth = () => Math.max(1, layout().slot * (1 - (props.candleGap ?? DEFAULT_CANDLE_GAP)));

  const targetCandles = createMemo((): Candle[] => {
    const frame = layout();
    return prices().flatMap((price, index) => {
      if (price === null) return [];
      const open = frame.price(price.open);
      const close = frame.price(price.close);
      return [
        {
          index,
          x: frame.xs[index] ?? frame.left,
          up: price.close >= price.open,
          wickTop: frame.price(price.high),
          wickBottom: frame.price(price.low),
          bodyTop: Math.min(open, close),
          bodyBottom: Math.max(open, close),
          volumeTop: price.volume === null ? null : frame.volumeY(price.volume),
        },
      ];
    });
  });

  const candles = createMorph({
    target: targetCandles,
    trigger: () => [props.data],
    mix: mixCandles,
    enabled: () => props.animate !== false,
  });
  const shownCandles = createMemo(() => candles().filter((candle) => !directions.isHidden(candle.up ? UP : DOWN)));

  const rowKeys = createMemo(() => props.data.map((row) => xKey(xCell(row, props.x))));
  const followed = createChartSync(
    () => props.syncId,
    rowKeys,
    () => hover.hover.index,
  );
  const activeIndex = () => hover.hover.index ?? followed();
  const ownHover = () => hover.hover.index !== null;

  const active = createMemo((): ActiveCandle | undefined => {
    const index = activeIndex();
    const price = index === null ? null : (prices()[index] ?? null);
    const row = index === null ? undefined : props.data[index];
    if (index === null || price === null || !row) return undefined;
    const frame = layout();
    const x = frame.xs[index] ?? frame.left;
    const label = text();
    const rows: TooltipRow[] = [
      { key: "open", label: label.open, value: formatValue(price.open) },
      { key: "high", label: label.high, color: upColor(), value: formatValue(price.high) },
      { key: "low", label: label.low, color: downColor(), value: formatValue(price.low) },
      { key: "close", label: label.close, color: colorOf(price.close >= price.open), value: formatValue(price.close) },
    ];
    if (price.volume !== null) {
      rows.push({ key: "volume", label: label.volume, value: formatVolume(price.volume) });
    }
    const anchor = hover.hover.offset ?? (MARGIN_TOP + frame.bottom) / 2;
    return {
      index,
      x,
      y: Math.min(Math.max(anchor, MARGIN_TOP), frame.bottom),
      placement: sidePlacement(x, frame.width),
      title: formatRowX(row),
      rows,
    };
  });

  const shown = createMemo<ActiveCandle | undefined>((previous) => active() ?? previous);
  const isActive = () => active() !== undefined;
  const hoverX = createSpring(() => shown()?.x ?? 0, isActive);
  const hoverY = createSpring(() => shown()?.y ?? 0, isActive);
  const rowTitles = createMemo(() => props.data.map(formatRowX), { lazy: true });
  const shownTitle = () => shown()?.title ?? "";
  const ready = () => layout().plotWidth > 0 && props.loading !== true;
  const intro = createIntro(ready, REVEAL_MS + GROW_MS);
  const entering = () => props.animate !== false && intro();
  const stagger = () => (props.data.length > 0 ? (REVEAL_MS * STAGGER_SHARE) / props.data.length : 0);
  const isDimmed = (candle: Candle) =>
    directions.isDimmed(candle.up ? UP : DOWN) || (isActive() && active()?.index !== candle.index);
  const nearActive = (position: number, label: string) =>
    isActive() &&
    Math.abs(position - hoverX()) <
      (estimateLabelWidth([shownTitle()]) + estimateLabelWidth([label])) / 2 + LABEL_CLEAR_GAP;

  const tableSeries = () => {
    const key = keys();
    const label = text();
    const base = [
      { key: key.open, label: label.open },
      { key: key.high, label: label.high },
      { key: key.low, label: label.low },
      { key: key.close, label: label.close },
    ];
    return props.volume === undefined ? base : [...base, { key: props.volume, label: label.volume }];
  };

  const tooltip = createMemo(
    (): TooltipState => ({
      visible: ownHover() && isActive(),
      x: hoverX(),
      y: hoverY(),
      width: layout().width,
      placement: shown()?.placement ?? "right",
      title: shownTitle(),
      rows: shown()?.rows ?? [],
    }),
  );

  return (
    <figure class="openbot-chart openbot-chart-candlestick" aria-busy={ariaFlag(props.loading === true)}>
      <ChartHeader legend={props.legend === true} series={directions} />
      <div
        ref={measure}
        class="openbot-chart-plot"
        style={plotStyle(props)}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          const indexes = shownCandles().map((candle) => candle.index);
          const nearest = nearestIndex(
            indexes.map((index) => layout().xs[index] ?? 0),
            event.clientX - bounds.left,
          );
          hover.select(nearest === null ? null : (indexes[nearest] ?? null), event.clientY - bounds.top);
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.onKeyDown(event)}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="bars-vertical" />}>
          <Show when={layout().plotWidth > 0}>
            <svg class="openbot-chart-svg" width={layout().width} height={layout().height} aria-hidden="true">
              <defs>
                <FadeMask
                  id={`${id}-grid`}
                  x={layout().left}
                  width={layout().plotWidth}
                  height={layout().height}
                  fade={GRID_FADE}
                />
              </defs>
              <g mask={`url(#${id}-grid)`}>
                <For each={layout().yTicks} keyed={false}>
                  {(tick) => (
                    <line
                      class="openbot-chart-grid-line"
                      x1={layout().left}
                      x2={layout().left + layout().plotWidth}
                      y1={tick().position}
                      y2={tick().position}
                    />
                  )}
                </For>
              </g>
              <g class={["openbot-chart-hover", { "is-visible": isActive() }]}>
                <line
                  class="openbot-chart-crosshair"
                  x1={hoverX()}
                  x2={hoverX()}
                  y1={MARGIN_TOP}
                  y2={layout().bottom}
                />
              </g>
              <g class="openbot-chart-candles">
                <For each={shownCandles()} keyed={false}>
                  {(candle, index) => (
                    <g
                      class={["openbot-chart-candle", { "is-dimmed": isDimmed(candle()) }]}
                      fill={colorOf(candle().up)}
                    >
                      <g
                        class={{ "openbot-chart-candle-enter": entering() }}
                        style={{ "--chart-candle-delay": `${Math.round(index * stagger())}ms` }}
                      >
                        <Show when={candle().volumeTop !== null}>
                          <rect
                            class="openbot-chart-candle-volume"
                            x={candle().x - candleWidth() / 2}
                            y={candle().volumeTop ?? layout().bottom}
                            width={candleWidth()}
                            height={Math.max(0, layout().bottom - (candle().volumeTop ?? layout().bottom))}
                            style={{ "transform-origin": `${candle().x}px ${layout().bottom}px` }}
                          />
                        </Show>
                        <rect
                          class="openbot-chart-candle-wick"
                          x={candle().x - WICK_WIDTH / 2}
                          y={candle().wickTop}
                          width={WICK_WIDTH}
                          height={Math.max(1, candle().wickBottom - candle().wickTop)}
                          style={{
                            "transform-origin": `${candle().x}px ${(candle().wickTop + candle().wickBottom) / 2}px`,
                          }}
                        />
                        <rect
                          class="openbot-chart-candle-body"
                          x={candle().x - candleWidth() / 2}
                          y={candle().bodyTop}
                          width={candleWidth()}
                          height={Math.max(1, candle().bodyBottom - candle().bodyTop)}
                          rx="1"
                          ry="1"
                          stroke={colorOf(candle().up)}
                          style={{
                            "transform-origin": `${candle().x}px ${(candle().bodyTop + candle().bodyBottom) / 2}px`,
                          }}
                        />
                      </g>
                    </g>
                  )}
                </For>
              </g>
            </svg>
            <div class="openbot-chart-labels" aria-hidden="true">
              <For each={layout().yTicks} keyed={false}>
                {(tick) => (
                  <span
                    class="openbot-chart-tick openbot-chart-tick-y"
                    style={{ left: `${layout().left - LABEL_GAP}px`, top: `${tick().position}px` }}
                  >
                    {tick().label}
                  </span>
                )}
              </For>
              <For each={layout().xTicks} keyed={false}>
                {(tick) => (
                  <span
                    class={["openbot-chart-tick", { "is-hidden": nearActive(tick().position, tick().label) }]}
                    style={{
                      left: `${tick().position}px`,
                      top: `${layout().bottom + X_LABEL_OFFSET}px`,
                      transform: xLabelTransform(tick().position, layout().width - tick().position),
                    }}
                  >
                    {tick().label}
                  </span>
                )}
              </For>
              <span
                class={["openbot-chart-x-pill", { "is-visible": isActive() }]}
                style={{
                  left: `${hoverX()}px`,
                  top: `${layout().bottom + X_LABEL_OFFSET}px`,
                  transform: xLabelTransform(hoverX(), layout().width - hoverX()),
                }}
              >
                <Show when={shown()}>{(point) => <DateTicker labels={rowTitles()} index={point().index} />}</Show>
              </span>
            </div>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartDataTable {...props} series={tableSeries()} />
    </figure>
  );
}

function mixCandles(from: readonly Candle[], to: readonly Candle[], progress: number): Candle[] {
  if (from.length !== to.length) return [...to];
  return to.map((target, position) => {
    const source = from[position];
    if (!source) return target;
    return {
      ...target,
      x: lerp(source.x, target.x, progress),
      wickTop: lerp(source.wickTop, target.wickTop, progress),
      wickBottom: lerp(source.wickBottom, target.wickBottom, progress),
      bodyTop: lerp(source.bodyTop, target.bodyTop, progress),
      bodyBottom: lerp(source.bodyBottom, target.bodyBottom, progress),
      volumeTop:
        source.volumeTop === null || target.volumeTop === null
          ? target.volumeTop
          : lerp(source.volumeTop, target.volumeTop, progress),
    };
  });
}
