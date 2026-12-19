import {
  type ChatChartCell,
  type ChatChartRow,
  type ChatChartSpec,
  chatChartReferences,
  normalizeChatChartDate,
} from "@openbot/contracts/chat-chart";
import { createMemo, Match, Switch } from "solid-js";
import { BarChart, type BarInterval } from "./BarChart";
import { CandlestickChart } from "./CandlestickChart";
import { ComposedChart, type ComposedSeries } from "./ComposedChart";
import { formatValue as defaultFormatValue } from "./chart-format";
import { ExternalChartTable } from "./chart-parts";
import type {
  ChartCell,
  ChartMarker,
  ChartReferenceArea,
  ChartReferenceLine,
  ChartRow,
  ChartSeries,
  ChartValueFormat,
  ChartX,
} from "./chart-types";
import { FunnelChart, type FunnelStage } from "./FunnelChart";
import { GanttChart } from "./GanttChart";
import { Gauge } from "./Gauge";
import type { GanttTask } from "./gantt-rows";
import type { GanttScale } from "./gantt-time";
import { HeatmapChart } from "./HeatmapChart";
import { PieChart } from "./PieChart";
import { RadarChart } from "./RadarChart";
import { RadialBarChart } from "./RadialBarChart";
import { RingChart } from "./RingChart";
import { SankeyChart, type SankeyData } from "./SankeyChart";
import { ScatterChart } from "./ScatterChart";
import { TrendChart } from "./TrendChart";

export type ChatChartFit = Readonly<{ height: number; legend: boolean; narrow: boolean; externalTable?: boolean }>;

export type ChatChartProps = Readonly<{ spec: ChatChartSpec; title: string; fit?: ChatChartFit | undefined }>;

type ChartSize = { height?: number; legend?: boolean };

const DAY_MS = 86_400_000;
const LEGEND_ROOM = 40;
const NARROW_LEGEND_ROOM = 72;
const MIN_PLOT = 48;
const BRUSH_ROOM = 52;
const MIN_BRUSH_HEIGHT = 210;
const RADAR_LEVELS = 5;
const NICE_STEPS = [1, 2, 2.5, 5, 10];
const CURRENCY_CODES = new Set(Intl.supportedValuesOf("currency"));
const PREFIX_SYMBOL = /^[$€£¥]$/u;
const PERCENT_UNIT = /^(%|percent|pct)$/iu;
const MONTH_ONLY = /^\d{4}-\d{2}$/u;
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/u;

const columnKey = (index: number) => `c${index}`;

function suffixUnit(unit: string): string | undefined {
  if (unit === "" || CURRENCY_CODES.has(unit) || PERCENT_UNIT.test(unit) || PREFIX_SYMBOL.test(unit)) return undefined;
  return unit;
}

function unitFormat(unit: string): ChartValueFormat {
  if (unit === "") return defaultFormatValue;
  if (CURRENCY_CODES.has(unit)) {
    const whole = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: unit,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
    const cents = new Intl.NumberFormat(undefined, { style: "currency", currency: unit, maximumFractionDigits: 2 });
    return (value) => (Number.isInteger(value) ? whole : cents).format(value);
  }
  if (PERCENT_UNIT.test(unit)) return (value) => `${defaultFormatValue(value)}%`;
  if (PREFIX_SYMBOL.test(unit)) return (value) => `${unit}${defaultFormatValue(value)}`;
  return (value) => `${defaultFormatValue(value)} ${unit}`;
}

function isDateColumn(rows: readonly ChatChartRow[], index: number): boolean {
  return rows.every((row) => {
    const cell = row[index];
    return typeof cell === "string" && normalizeChatChartDate(cell) !== undefined;
  });
}

function chartDate(text: string): Date {
  const value = normalizeChatChartDate(text) ?? text;
  if (MONTH_ONLY.test(value)) return new Date(`${value}-01T00:00`);
  if (DAY_ONLY.test(value)) return new Date(`${value}T00:00`);
  return new Date(value);
}

function chartCell(cell: ChatChartCell, asDate: boolean): ChartCell {
  return asDate && typeof cell === "string" ? chartDate(cell) : cell;
}

function chartRows(spec: ChatChartSpec, datesInFirstColumn: boolean): ChartRow[] {
  const firstIsDate = datesInFirstColumn && isDateColumn(spec.rows, 0);
  return spec.rows.map((row) =>
    Object.fromEntries(row.map((cell, index) => [columnKey(index), chartCell(cell, index === 0 && firstIsDate)])),
  );
}

function valueSeries(spec: ChatChartSpec): ChartSeries[] {
  return spec.columns.slice(1).map((label, index) => ({ key: columnKey(index + 1), label }));
}

function barIntervals(spec: ChatChartSpec): readonly BarInterval[] | undefined {
  const plot = spec.plot;
  if (plot?.kind === "boxplot") {
    return plot.intervals.map(({ from, to, low, median, high }) => ({ from, to, whiskers: { low, median, high } }));
  }
  if (plot?.kind !== "waterfall") return undefined;
  return plot.intervals.map(({ from, to, total }) => ({
    from,
    to,
    ...(!total && { endLabel: spec.columns[2] }),
    color: total ? "var(--chart-1)" : to >= from ? "var(--chart-positive)" : "var(--chart-negative)",
  }));
}

function referenceLines(spec: ChatChartSpec, label: string): ChartReferenceLine[] {
  const target = spec.target;
  if (!target) return [];
  return [{ axis: "value", at: target.value, label }];
}

function referenceAreas(spec: ChatChartSpec, label: string): ChartReferenceArea[] {
  const range = spec.range;
  if (!range) return [];
  return [{ axis: "value", from: range.from, to: range.to, label }];
}

function chartMarkers(spec: ChatChartSpec, rows: readonly ChartRow[]): ChartMarker[] {
  return (spec.markers ?? []).flatMap(({ row, label }) => {
    const x = rows[row]?.[columnKey(0)];
    return x == null ? [] : [{ x, label }];
  });
}

function chartForecast(spec: ChatChartSpec, rows: readonly ChartRow[]) {
  if (spec.forecastAfter === undefined) return undefined;
  const from = rows[spec.forecastAfter]?.[columnKey(0)];
  return from == null ? undefined : { from };
}

function text(cell: ChatChartCell | undefined): string {
  return cell === null || cell === undefined ? "" : String(cell);
}

function amount(cell: ChatChartCell | undefined): number {
  return typeof cell === "number" ? cell : 0;
}

function funnelStages(spec: ChatChartSpec): FunnelStage[] {
  return spec.rows.map((row) => ({ label: text(row[0]), value: amount(row[1]) }));
}

function sankeyData(spec: ChatChartSpec): SankeyData {
  const names = [...new Set(spec.rows.flatMap((row) => [text(row[0]), text(row[1])]))];
  return {
    nodes: names.map((name) => ({ id: name, label: name })),
    links: spec.rows.map((row) => ({ source: text(row[0]), target: text(row[1]), value: amount(row[2]) })),
  };
}

function distinctGroups(spec: ChatChartSpec, index: number): ChartSeries[] {
  const names = [...new Set(spec.rows.map((row) => text(row[index])).filter((name) => name !== ""))];
  return names.map((name) => ({ key: name, label: name }));
}

function ganttTasks(spec: ChatChartSpec): GanttTask[] {
  return spec.rows.map((row, index) => {
    const group = text(row[3]);
    return {
      id: `task-${index}`,
      name: text(row[0]),
      start: ganttInput(text(row[1])),
      end: ganttInput(text(row[2])),
      ...(group === "" ? {} : { group }),
    };
  });
}

function ganttInput(value: string): ChartX {
  return DAY_ONLY.test(value) ? value : chartDate(value);
}

function ganttTimes(spec: ChatChartSpec): number[] {
  return spec.rows.flatMap((row) => [chartDate(text(row[1])).getTime(), chartDate(text(row[2])).getTime()]);
}

function ganttScale(spec: ChatChartSpec): GanttScale {
  const times = ganttTimes(spec);
  const days = (Math.max(...times) - Math.min(...times)) / DAY_MS;
  if (days <= 21) return "day";
  return days <= 120 ? "week" : "month";
}

function ganttFocus(spec: ChatChartSpec): { focus?: Date } {
  const times = ganttTimes(spec);
  const first = Math.min(...times);
  const now = Date.now();
  if (now >= first && now <= Math.max(...times) + DAY_MS) return {};
  return { focus: new Date(first) };
}

function radarMax(spec: ChatChartSpec): number {
  const high = Math.max(0, ...spec.rows.flatMap((row) => row.slice(1).map(amount)));
  if (high === 0) return RADAR_LEVELS;
  const raw = high / RADAR_LEVELS;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = NICE_STEPS.map((factor) => factor * magnitude).find((candidate) => candidate >= raw) ?? raw;
  return step * RADAR_LEVELS;
}

function plotSize(fit: ChatChartFit | undefined, legend: boolean): ChartSize {
  if (!fit) return {};
  const shown = fit.legend && legend;
  const room = fit.narrow ? NARROW_LEGEND_ROOM : LEGEND_ROOM;
  return { height: Math.max(MIN_PLOT, fit.height - (shown ? room : 0)), legend: shown };
}

function fullSize(fit: ChatChartFit | undefined): ChartSize {
  return fit ? { height: Math.max(MIN_PLOT, fit.height) } : {};
}

function sideLegendSize(fit: ChatChartFit | undefined): ChartSize {
  return fit ? { height: Math.max(MIN_PLOT, fit.height), legend: fit.legend && !fit.narrow } : {};
}

function gaugeMax(spec: ChatChartSpec): number {
  const max = spec.rows[0]?.[1];
  if (typeof max === "number") return max;
  return Math.max(100, amount(spec.rows[0]?.[0]));
}

export function ChatChart(props: ChatChartProps) {
  return (
    <ExternalChartTable value={() => props.fit?.externalTable === true}>
      <ChartDrawing {...props} />
    </ExternalChartTable>
  );
}

function ChartDrawing(props: ChatChartProps) {
  const format = createMemo(() => unitFormat(props.spec.unit));
  const datedRows = createMemo(() => chartRows(props.spec, true), { lazy: true });
  const rows = createMemo(() => chartRows(props.spec, false), { lazy: true });
  const series = createMemo(() => valueSeries(props.spec));
  const funnel = createMemo(() => funnelStages(props.spec), { lazy: true });
  const sankey = createMemo(() => sankeyData(props.spec), { lazy: true });
  const scatterSeries = createMemo(
    () =>
      props.spec.columns.length > 2
        ? distinctGroups(props.spec, 2)
        : [{ key: columnKey(1), label: props.spec.columns[1] ?? "" }],
    { lazy: true },
  );
  const ganttGroups = createMemo(() => distinctGroups(props.spec, 3), { lazy: true });
  const tasks = createMemo(() => ganttTasks(props.spec), { lazy: true });
  const column = (index: number) => props.spec.columns[index] ?? "";
  const xLabel = () => column(0);
  const seriesSize = () => plotSize(props.fit, series().length > 1);
  const references = createMemo(() => chatChartReferences(props.spec, format()));
  const lines = createMemo(() => referenceLines(props.spec, references().target));
  const areas = createMemo(() => referenceAreas(props.spec, references().range));
  const markers = createMemo(() => chartMarkers(props.spec, datedRows()), { lazy: true });
  const forecast = createMemo(() => chartForecast(props.spec, datedRows()), { lazy: true });
  const intervals = createMemo(() => barIntervals(props.spec), { lazy: true });
  const profitLoss = () => props.spec.plot?.kind === "profit-loss";
  const brush = () => props.spec.brush && (!props.fit || props.fit.height >= MIN_BRUSH_HEIGHT);
  const trendSize = () => {
    const fit = props.fit;
    const sized = plotSize(fit, profitLoss() || series().length > 1);
    if (!fit || !brush()) return sized;
    return {
      ...sized,
      height: Math.max(MIN_PLOT, (sized.height ?? fit.height) - BRUSH_ROOM - (sized.legend ? 0 : LEGEND_ROOM)),
    };
  };
  const band = createMemo(() =>
    props.spec.plot?.kind === "band" ? { lower: columnKey(1), upper: columnKey(2) } : undefined,
  );
  const mixed = createMemo((): ComposedSeries[] => {
    const plot = props.spec.plot;
    if (plot?.kind !== "composed") return [];
    return series().map((entry, index) => ({ ...entry, kind: plot.marks[index] ?? "bar" }));
  });
  const trendVariant = () => (props.spec.type === "area" ? "area" : "line");
  const endMarker = () => (props.spec.labels ? "value" : undefined);
  const barVariant = () => (props.spec.plot?.kind === "lollipop" ? "lollipop" : "bar");
  const barSize = () => (intervals() ? { ...fullSize(props.fit), legend: false } : seriesSize());
  return (
    <Switch>
      <Match when={props.spec.type === "line" || props.spec.type === "area"}>
        <TrendChart
          variant={trendVariant()}
          title={props.title}
          data={datedRows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          series={series()}
          {...trendSize()}
          formatValue={format()}
          curve={props.spec.curve}
          endMarker={endMarker()}
          fadeEdges={false}
          referenceLines={lines()}
          referenceAreas={areas()}
          markers={markers()}
          forecast={forecast()}
          band={band()}
          profitLoss={profitLoss()}
          trendLine={props.spec.trend}
          brush={brush()}
        />
      </Match>
      <Match when={props.spec.plot?.kind === "composed"}>
        <ComposedChart
          title={props.title}
          data={rows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          series={mixed()}
          {...seriesSize()}
          curve={props.spec.curve}
          referenceLines={lines()}
          referenceAreas={areas()}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.plot?.kind === "rings"}>
        <RingChart
          title={props.title}
          data={rows()}
          label={columnKey(0)}
          value={columnKey(1)}
          max={columnKey(2)}
          labelHeader={xLabel()}
          valueLabel={column(1)}
          maxLabel={column(2)}
          {...sideLegendSize(props.fit)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.plot?.kind === "radial"}>
        <RadialBarChart
          title={props.title}
          data={rows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          series={series()}
          {...fullSize(props.fit)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "bar"}>
        <BarChart
          title={props.title}
          data={rows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          series={series()}
          stacked={props.spec.stacked}
          orientation={props.spec.horizontal ? "horizontal" : "vertical"}
          {...barSize()}
          variant={barVariant()}
          intervals={intervals()}
          valueLabels={props.spec.labels}
          referenceLines={lines()}
          referenceAreas={areas()}
          trendLine={props.spec.trend}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "radar"}>
        <RadarChart
          title={props.title}
          max={radarMax(props.spec)}
          levels={RADAR_LEVELS}
          data={rows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          series={series()}
          {...seriesSize()}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "pie"}>
        <PieChart
          title={props.title}
          data={rows()}
          label={columnKey(0)}
          value={columnKey(1)}
          labelHeader={xLabel()}
          valueLabel={column(1)}
          innerRadius={0.7}
          {...sideLegendSize(props.fit)}
          formatValue={format()}
          centerUnit={suffixUnit(props.spec.unit)}
        />
      </Match>
      <Match when={props.spec.type === "funnel"}>
        <FunnelChart
          title={props.title}
          data={funnel()}
          valueLabel={column(1)}
          {...fullSize(props.fit)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "scatter"}>
        <ScatterChart
          title={props.title}
          data={rows()}
          x={columnKey(0)}
          y={columnKey(1)}
          xLabel={xLabel()}
          yLabel={column(1)}
          series={scatterSeries()}
          {...(props.spec.columns.length > 2 ? { group: columnKey(2) } : {})}
          {...plotSize(props.fit, props.spec.columns.length > 2)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "heatmap"}>
        <HeatmapChart
          title={props.title}
          data={datedRows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          value={columnKey(1)}
          valueLabel={column(1)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "sankey"}>
        <SankeyChart
          title={props.title}
          data={sankey()}
          valueLabel={column(2)}
          {...fullSize(props.fit)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "gauge"}>
        <Gauge
          title={props.title}
          label={xLabel()}
          value={amount(props.spec.rows[0]?.[0])}
          min={0}
          max={gaugeMax(props.spec)}
          {...fullSize(props.fit)}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "candlestick"}>
        <CandlestickChart
          title={props.title}
          data={datedRows()}
          x={columnKey(0)}
          xLabel={xLabel()}
          open={columnKey(1)}
          high={columnKey(2)}
          low={columnKey(3)}
          close={columnKey(4)}
          {...(props.spec.columns.length > 5 ? { volume: columnKey(5) } : {})}
          {...(props.fit ? { ...fullSize(props.fit), legend: false } : {})}
          formatValue={format()}
        />
      </Match>
      <Match when={props.spec.type === "gantt"}>
        <GanttChart
          title={props.title}
          tasks={tasks()}
          groups={ganttGroups()}
          labelTitle={xLabel()}
          scale={ganttScale(props.spec)}
          {...ganttFocus(props.spec)}
          {...(props.fit ? { legend: props.fit.legend && !props.fit.narrow } : {})}
          revealed
        />
      </Match>
    </Switch>
  );
}
