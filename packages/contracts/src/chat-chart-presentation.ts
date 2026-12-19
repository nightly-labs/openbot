import type { ChatChartRow, ChatChartType } from "./chat-chart";

type ChartMark = "bar" | "line" | "area";

type WaterfallStep = Readonly<{ from: number; to: number; total: boolean }>;
type BoxPlot = Readonly<{ from: number; to: number; low: number; median: number; high: number }>;

type ChartPlot =
  | Readonly<{ kind: "lollipop" | "profit-loss" | "band" | "rings" | "radial" }>
  | Readonly<{ kind: "composed"; marks: readonly ChartMark[] }>
  | Readonly<{ kind: "waterfall"; intervals: readonly WaterfallStep[] }>
  | Readonly<{ kind: "boxplot"; intervals: readonly BoxPlot[] }>;

type Annotation = Readonly<{ row: number; label: string }>;

export type ChatChartPresentation = Readonly<{
  plot?: ChartPlot;
  target?: Readonly<{ value: number; label: string }>;
  range?: Readonly<{ from: number; to: number; label: string }>;
  markers?: readonly Annotation[];
  forecastAfter?: number;
  trend?: true;
  labels?: true;
  brush?: true;
  curve?: "linear" | "step";
}>;

type ChartData = Readonly<{
  type: ChatChartType;
  rows: readonly ChatChartRow[];
  stacked: boolean;
  horizontal: boolean;
}>;

const MAX_MARKERS = 8;
const MAX_LABEL = 60;
const MAX_RINGS = 8;
const MAX_RADIAL_BARS = 48;
export const TRUE_VALUE = /^(true|yes|1)$/iu;
const OPTION = /^(variant|marks|target|range|marker|forecastAfter|trend|labels|brush|curve)\s*:\s*([^,]*)$/iu;

function waterfall(rows: readonly ChatChartRow[]): ChartPlot | undefined {
  const intervals: WaterfallStep[] = [];
  let balance = 0;
  for (const [, change, total] of rows) {
    if (typeof total === "number" && change === null) {
      intervals.push({ from: 0, to: total, total: true });
      balance = total;
    } else if (typeof change === "number" && total === null && Number.isFinite(balance + change)) {
      intervals.push({ from: balance, to: balance + change, total: false });
      balance += change;
    } else return undefined;
  }
  return { kind: "waterfall", intervals };
}

function boxPlot(rows: readonly ChatChartRow[]): ChartPlot | undefined {
  const intervals: BoxPlot[] = [];
  for (const [, low, from, median, to, high] of rows) {
    if (
      typeof low !== "number" ||
      typeof from !== "number" ||
      typeof median !== "number" ||
      typeof to !== "number" ||
      typeof high !== "number" ||
      low > from ||
      from > median ||
      median > to ||
      to > high
    )
      return undefined;
    intervals.push({ low, from, median, to, high });
  }
  return { kind: "boxplot", intervals };
}

function isMark(word: string): word is ChartMark {
  return word === "bar" || word === "line" || word === "area";
}

function chartPlot(data: ChartData, variant: string, marks: string): ChartPlot | undefined {
  const { rows, type } = data;
  const count = (rows[0]?.length ?? 1) - 1;
  if (type !== "bar") {
    if (variant === "profit-loss" && count === 1) return { kind: "profit-loss" };
    if (
      type === "line" &&
      variant === "band" &&
      (count === 2 || count === 3) &&
      rows.every(
        ([, low, high]) =>
          low === null || high === null || (typeof low === "number" && typeof high === "number" && low <= high),
      )
    )
      return { kind: "band" };
    return undefined;
  }
  if (data.stacked) return undefined;
  if (variant === "lollipop") return { kind: "lollipop" };
  if (variant === "waterfall" && count === 2) return waterfall(rows);
  if (variant === "boxplot" && count === 5) return boxPlot(rows);
  if (data.horizontal) return undefined;
  if (
    variant === "rings" &&
    count === 2 &&
    rows.length <= MAX_RINGS &&
    rows.every(([, value, max]) => typeof value === "number" && value >= 0 && typeof max === "number" && max > 0)
  ) {
    return { kind: "rings" };
  }
  if (
    variant === "radial" &&
    count === 1 &&
    rows.length <= MAX_RADIAL_BARS &&
    rows.every(([, value]) => typeof value === "number" && value >= 0)
  )
    return { kind: "radial" };
  const kinds = marks.split(/\s+/u);
  if (kinds.length === count && kinds.every(isMark) && kinds.includes("bar") && new Set(kinds).size > 1) {
    return { kind: "composed", marks: kinds };
  }
  return undefined;
}

function annotation(value: string) {
  const [at = "", label = ""] = value.split("|", 2);
  return { at: at.trim(), label: label.trim().slice(0, MAX_LABEL) };
}

function targetLine(text: string) {
  const { at, label } = annotation(text);
  const value = Number(at);
  return at !== "" && Number.isFinite(value) ? { value, label } : undefined;
}

function targetRange(text: string) {
  const { at, label } = annotation(text);
  const limits = at.split("..");
  if (limits.length !== 2 || limits.some((limit) => !limit.trim())) return undefined;
  const from = Number(limits[0]);
  const to = Number(limits[1]);
  return Number.isFinite(from) && Number.isFinite(to) && from < to ? { from, to, label } : undefined;
}

function matchingRow(rows: readonly ChatChartRow[], at: string): number | undefined {
  const index = rows.findIndex((row) => row[0] === at);
  if (index < 0 || rows.findLastIndex((row) => row[0] === at) !== index) return undefined;
  return index;
}

export function chatChartPresentation(lines: readonly string[], data: ChartData): ChatChartPresentation {
  const timeSeries = data.type === "line" || data.type === "area";
  if (!timeSeries && data.type !== "bar") return {};
  const options = new Map<string, string>();
  const events: string[] = [];
  for (const line of lines) {
    const match = OPTION.exec(line);
    if (!match?.[1]) continue;
    const key = match[1].toLowerCase();
    const value = match[2]?.trim() ?? "";
    if (key !== "marker") options.set(key, value);
    else if (timeSeries && events.length < MAX_MARKERS) events.push(value);
  }
  if (options.size === 0 && events.length === 0) return {};
  const markers: Annotation[] = events.flatMap((value) => {
    const { at, label } = annotation(value);
    const row = matchingRow(data.rows, at);
    return row !== undefined && label ? [{ row, label }] : [];
  });
  const option = (key: string) => options.get(key) ?? "";
  const plot = chartPlot(data, option("variant").toLowerCase(), option("marks").toLowerCase());
  if (plot?.kind === "rings" || plot?.kind === "radial") return { plot };
  const target = targetLine(option("target"));
  const range = targetRange(option("range"));
  const anchor =
    timeSeries && options.has("forecastafter") ? matchingRow(data.rows, option("forecastafter")) : undefined;
  const forecastAfter = anchor !== undefined && anchor < data.rows.length - 1 ? anchor : undefined;
  const curve = option("curve").toLowerCase();
  const plain = !plot || plot.kind === "lollipop" || plot.kind === "profit-loss";
  return {
    ...(plot && { plot }),
    ...(target && { target }),
    ...(range && { range }),
    ...(markers.length > 0 && { markers }),
    ...(forecastAfter !== undefined && { forecastAfter }),
    ...(plain && !data.stacked && TRUE_VALUE.test(option("trend")) && { trend: true }),
    ...(plain && TRUE_VALUE.test(option("labels")) && { labels: true }),
    ...(timeSeries && data.rows.length > 2 && TRUE_VALUE.test(option("brush")) && { brush: true }),
    ...((timeSeries || plot?.kind === "composed") && (curve === "linear" || curve === "step") && { curve }),
  };
}
