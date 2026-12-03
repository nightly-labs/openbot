export type ChartX = string | number | Date;

export type ChartCell = ChartX | null | undefined;

export type ChartRow = Readonly<Record<string, ChartCell>>;

export type ChartSeries = Readonly<{
  key: string;
  label: string;
  color?: string | undefined;
}>;

export type ChartValueFormat = (value: number) => string;

export type ChartXFormat = (value: ChartX) => string;

export type ChartCurve = "monotone" | "linear" | "step";

export type ChartSize = Readonly<{ width: number; height: number }>;

export type ChartMargin = Readonly<{ top: number; right: number; bottom: number; left: number }>;

export type ChartFrameProps = Readonly<{
  data: readonly ChartRow[];
  x: string;
  xLabel?: string | undefined;
  series: readonly ChartSeries[];
  title: string;
  height?: number | undefined;
  aspectRatio?: string | undefined;
  legend?: boolean | undefined;
  animate?: boolean | undefined;
  loading?: boolean | undefined;
  valueAxis?: boolean | undefined;
  syncId?: string | undefined;
  formatValue?: ChartValueFormat | undefined;
  formatX?: ChartXFormat | undefined;
}>;

export type ChartEndMarker = "dot" | "value";

export type RowWindow = Readonly<{ start: number; end: number }>;

export type ChartReferenceLine =
  | Readonly<{ axis: "value"; at: number; label?: string }>
  | Readonly<{ axis: "x"; at: ChartX; label?: string }>;

export type ChartReferenceArea =
  | Readonly<{ axis: "value"; from: number; to: number; label?: string }>
  | Readonly<{ axis: "x"; from: ChartX; to: ChartX; label?: string }>;

export type ChartMarker = Readonly<{ x: ChartX; label: string; detail?: string | undefined }>;

export type ChartForecast = Readonly<{ from: ChartX; label?: string }>;

export type ChartTrendLine = boolean | readonly string[];

export type ChartProfitLoss = boolean | Readonly<{ positiveLabel?: string; negativeLabel?: string }>;

export type ChartBarVariant = "bar" | "lollipop";
