import { Button } from "@openbot/ui/button";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createContext, createMemo, For, Match, type ParentProps, Show, Switch, useContext } from "solid-js";
import { formatValue as defaultFormatValue, numericCell, titleFormat } from "./chart-format";
import { labelWidth, xCell } from "./chart-scales";
import type { SeriesState } from "./chart-series";
import type { ChartFrameProps, ChartRow, ChartSeries, ChartValueFormat } from "./chart-types";
import "./charts.css";

const PALETTE_SIZE = 8;
const TOOLTIP_OFFSET = 16;
const TOOLTIP_GAP = 6;
const FLIP_FROM = 0.6;
const MASK_BLEED = 4;
const CATEGORY_LABEL_SPACING = 8;
const X_LABEL_OFFSET = 10;
const SKELETON_GRID = [0.5, 13.5, 26.5, 39.5];
const SKELETON_TREND = "M0,30 C10,28 16,22 26,23 C36,24 40,14 52,15 C64,16 68,20 78,12 C86,6 92,9 100,6";
const SKELETON_BARS = [0.82, 0.6, 0.38, 0.2];
const SKELETON_COLUMNS = [0.45, 0.7, 0.55, 0.85, 0.62, 0.38, 0.74];

export type TooltipRow = Readonly<{ key: string; label: string; color?: string; value: string }>;

export type TooltipPlacement = "right" | "left" | "above" | "below";

export type TooltipNote = Readonly<{ key: string; label: string; detail?: string | undefined }>;

export type TooltipState = Readonly<{
  visible: boolean;
  x: number;
  y: number;
  width: number;
  placement: TooltipPlacement;
  title: string;
  rows: readonly TooltipRow[];
  notes?: readonly TooltipNote[];
}>;

type LegendKey = Readonly<{ key: string; label: string; color: string }>;

export type LegendKeys = Readonly<{
  items: readonly LegendKey[];
  isDimmed: (key: string) => boolean;
  focus: (key: string | null) => void;
}>;

export function seriesColor(series: ChartSeries, index: number): string {
  if (series.color) return series.color;
  return index < PALETTE_SIZE ? `var(--chart-${index + 1})` : "var(--chart-other)";
}

export function ariaFlag(value: boolean): "true" | "false" {
  return value ? "true" : "false";
}

export function plotStyle(props: Pick<ChartFrameProps, "height" | "aspectRatio">): JSX.CSSProperties {
  if (props.height !== undefined) return { height: `${props.height}px` };
  if (props.aspectRatio !== undefined) return { "aspect-ratio": props.aspectRatio };
  return { "aspect-ratio": "2 / 1", "min-height": "var(--chart-min-plot-height, 180px)" };
}

export function sidePlacement(x: number, width: number): TooltipPlacement {
  return x > width * FLIP_FROM ? "left" : "right";
}

export function showLegend(props: Pick<ChartFrameProps, "legend" | "series">): boolean {
  return props.legend ?? props.series.length > 1;
}

export function xLabelTransform(roomBefore: number, roomAfter: number): string {
  return `translateX(clamp(${-roomBefore}px, -50%, calc(${roomAfter}px - 100%)))`;
}

export function barCategoryLabels(frame: {
  categories: readonly string[];
  centers: readonly number[];
  width: number;
  bottom: number;
}) {
  const labels = [];
  let availableFrom = 0;
  for (const [band, text] of frame.categories.entries()) {
    const center = frame.centers[band] ?? 0;
    if (center < availableFrom) continue;
    const width = Math.min(frame.width, labelWidth(text));
    const left = Math.max(0, Math.min(center - width / 2, frame.width - width));
    if (left < availableFrom) continue;
    availableFrom = left + width + CATEGORY_LABEL_SPACING;
    labels.push({
      text,
      band,
      style: {
        left: `${center}px`,
        top: `${frame.bottom + X_LABEL_OFFSET}px`,
        transform: xLabelTransform(center, frame.width - center),
        "max-width": "100%",
      },
    });
  }
  return labels;
}

export function createRowTitle(props: Pick<ChartFrameProps, "data" | "x" | "formatX">): (row: ChartRow) => string {
  const fallback = createMemo(() => titleFormat(props.data.map((row) => xCell(row, props.x) ?? "")), { lazy: true });
  return (row) => (props.formatX ?? fallback())(xCell(row, props.x) ?? "");
}

export function ChartHeader(props: {
  legend: boolean;
  series: SeriesState;
  zoomed?: boolean;
  onResetZoom?: () => void;
  keys?: LegendKeys | undefined;
}) {
  const { t } = useText();
  return (
    <Show when={props.legend || props.zoomed}>
      <div class="openbot-chart-header">
        <Show when={props.legend}>
          <Show when={props.keys} fallback={<ChartLegend series={props.series} />}>
            {(keys) => <ChartKeyLegend keys={keys()} />}
          </Show>
        </Show>
        <Show when={props.zoomed}>
          <Button class="openbot-chart-reset" variant="ghost" size="xs" onClick={() => props.onResetZoom?.()}>
            {t("chart.range.reset")}
          </Button>
        </Show>
      </div>
    </Show>
  );
}

function ChartLegend(props: { series: SeriesState }) {
  return (
    <ul class="openbot-chart-legend">
      <For each={props.series.all()} keyed={false}>
        {(entry) => (
          <li>
            <button
              type="button"
              class={[
                "openbot-chart-legend-item",
                {
                  "is-hidden": props.series.isHidden(entry().key),
                  "is-faded": props.series.isDimmed(entry().key),
                },
              ]}
              aria-pressed={ariaFlag(!props.series.isHidden(entry().key))}
              onClick={() => props.series.toggle(entry().key)}
              onPointerEnter={() => props.series.focus(entry().key)}
              onPointerLeave={() => props.series.focus(null)}
              onFocus={() => props.series.focus(entry().key)}
              onBlur={() => props.series.focus(null)}
            >
              <span class="openbot-chart-swatch" style={{ "--chart-swatch": entry().color }} />
              {entry().label}
            </button>
          </li>
        )}
      </For>
    </ul>
  );
}

function ChartKeyLegend(props: { keys: LegendKeys }) {
  return (
    <ul class="openbot-chart-legend">
      <For each={props.keys.items} keyed={false}>
        {(entry) => (
          <li>
            <button
              type="button"
              class={["openbot-chart-legend-item", { "is-faded": props.keys.isDimmed(entry().key) }]}
              onPointerEnter={() => props.keys.focus(entry().key)}
              onPointerLeave={() => props.keys.focus(null)}
              onFocus={() => props.keys.focus(entry().key)}
              onBlur={() => props.keys.focus(null)}
            >
              <span class="openbot-chart-swatch" style={{ "--chart-swatch": entry().color }} />
              {entry().label}
            </button>
          </li>
        )}
      </For>
    </ul>
  );
}

export type ChartSkeletonKind = "trend" | "bars-vertical" | "bars-horizontal" | "ring" | "arc";

export function ChartSkeleton(props: { kind: ChartSkeletonKind }) {
  const radial = () => props.kind === "ring" || props.kind === "arc";
  return (
    <div class={["openbot-chart-skeleton", { "is-radial": radial() }]} aria-hidden="true">
      <Switch>
        <Match when={radial()}>
          <span class={["openbot-chart-skeleton-ring", { "is-arc": props.kind === "arc" }]} />
        </Match>
        <Match when={props.kind === "trend"}>
          <svg class="openbot-chart-skeleton-trend" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
            <For each={SKELETON_GRID}>
              {(y) => (
                <line
                  class="openbot-chart-skeleton-grid"
                  x1="0"
                  x2="100"
                  y1={y}
                  y2={y}
                  vector-effect="non-scaling-stroke"
                  shape-rendering="crispEdges"
                />
              )}
            </For>
            <path d={SKELETON_TREND} vector-effect="non-scaling-stroke" />
          </svg>
        </Match>
        <Match when={props.kind === "bars-horizontal"}>
          <div class="openbot-chart-skeleton-rows">
            <For each={SKELETON_BARS}>{(share) => <span style={{ width: `${share * 100}%` }} />}</For>
          </div>
        </Match>
        <Match when={props.kind === "bars-vertical"}>
          <div class="openbot-chart-skeleton-columns">
            <For each={SKELETON_COLUMNS}>{(share) => <span style={{ height: `${share * 100}%` }} />}</For>
          </div>
        </Match>
      </Switch>
    </div>
  );
}

export function ChartTooltip(props: { state: TooltipState }) {
  return (
    <div
      class={["openbot-chart-tooltip", { "is-visible": props.state.visible }]}
      style={{ transform: tooltipTransform(props.state) }}
      aria-hidden="true"
    >
      <div class="openbot-chart-tooltip-title">{props.state.title}</div>
      <div class="openbot-chart-tooltip-rows">
        <For each={props.state.rows} keyed={false}>
          {(row) => (
            <>
              <Show when={row().color} fallback={<span />}>
                {(color) => <span class="openbot-chart-swatch" style={{ background: color() }} />}
              </Show>
              <span class="openbot-chart-tooltip-label">{row().label}</span>
              <span class="openbot-chart-tooltip-value">{row().value}</span>
            </>
          )}
        </For>
      </div>
      <Show when={(props.state.notes?.length ?? 0) > 0}>
        <ul class="openbot-chart-tooltip-notes">
          <For each={props.state.notes ?? []} keyed={false}>
            {(note) => (
              <li>
                <span class="openbot-chart-tooltip-note">{note().label}</span>
                <Show when={note().detail}>
                  {(detail) => <span class="openbot-chart-tooltip-detail">{detail()}</span>}
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
}

export const ExternalChartTable = createContext<() => boolean>(() => false, { name: "ExternalChartTable" });

export function ChartTableFallback(props: ParentProps) {
  const hasTable = useContext(ExternalChartTable);
  return <Show when={!hasTable()}>{props.children}</Show>;
}

export type ChartDataTableProps = ChartFrameProps & {
  columnFormats?: Readonly<Record<string, ChartValueFormat>>;
  rowNote?: (index: number) => string | undefined;
};

export function ChartDataTable(props: ChartDataTableProps) {
  const formatFor = (key: string) => props.columnFormats?.[key] ?? props.formatValue ?? defaultFormatValue;
  const formatX = createRowTitle(props);
  const rowTitle = (row: ChartFrameProps["data"][number], index: number) => {
    const note = props.rowNote?.(index);
    const title = formatX(row);
    return note ? `${title} · ${note}` : title;
  };
  const cell = (row: ChartFrameProps["data"][number], key: string) => {
    const value = numericCell(row[key]);
    return value === null ? "" : formatFor(key)(value);
  };
  return (
    <ChartTableFallback>
      <div class="openbot-chart-sr-only">
        <table>
          <caption>{props.title}</caption>
          <thead>
            <tr>
              <th scope="col">{props.xLabel ?? props.x}</th>
              <For each={props.series} keyed={false}>
                {(entry) => <th scope="col">{entry().label}</th>}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={props.data} keyed={false}>
              {(row, index) => (
                <tr>
                  <th scope="row">{rowTitle(row(), index)}</th>
                  <For each={props.series} keyed={false}>
                    {(entry) => <td>{cell(row(), entry().key)}</td>}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </ChartTableFallback>
  );
}

export function FadeMask(props: { id: string; x: number; width: number; height: number; fade: number }) {
  return (
    <>
      <linearGradient
        id={`${props.id}-gradient`}
        gradientUnits="userSpaceOnUse"
        x1={props.x}
        x2={props.x + props.width}
        y1="0"
        y2="0"
      >
        <stop offset="0" stop-color="white" stop-opacity="0" />
        <stop offset={props.fade} stop-color="white" stop-opacity="1" />
        <stop offset={1 - props.fade} stop-color="white" stop-opacity="1" />
        <stop offset="1" stop-color="white" stop-opacity="0" />
      </linearGradient>
      <mask
        id={props.id}
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width={props.x * 2 + props.width}
        height={props.height}
      >
        <rect
          x={props.x - MASK_BLEED}
          y="0"
          width={props.width + MASK_BLEED * 2}
          height={props.height}
          fill={`url(#${props.id}-gradient)`}
        />
      </mask>
    </>
  );
}

function tooltipTransform(state: TooltipState): string {
  const inside = (x: string) => `clamp(0px, ${x}, calc(${state.width}px - 100%))`;
  switch (state.placement) {
    case "left":
      return `translate(${inside(`${state.x - TOOLTIP_OFFSET}px - 100%`)}, calc(${state.y}px - 50%))`;
    case "above":
      return `translate(${inside(`${state.x}px - 50%`)}, calc(${state.y - TOOLTIP_GAP}px - 100%))`;
    case "below":
      return `translate(${inside(`${state.x}px - 50%`)}, ${state.y + TOOLTIP_GAP}px)`;
    default:
      return `translate(${inside(`${state.x + TOOLTIP_OFFSET}px`)}, calc(${state.y}px - 50%))`;
  }
}
