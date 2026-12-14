import { type ChatChartCell, type ChatChartSpec, parseChatChart } from "@openbot/contracts/chat-chart";

const WIDTH = 800;
const PLOT_HEIGHT = 220;
const PAD_TOP = 12;
const PAD_BOTTOM = 28;
const SERIES_COLORS = 6;
const LABEL_CHARACTER_WIDTH = 6.6;
const MAX_X_LABELS = 12;
const HORIZONTAL_ROW = 26;
const MAX_HORIZONTAL_LABEL = 160;

export const STATIC_CHART_STYLE = `
.figure { margin: 0; position: relative; }
.figure figcaption { font-weight: 600; margin-bottom: 8px; }
.figure svg { direction: ltr; display: block; width: 100%; max-width: 960px; height: auto; overflow: visible; }
.figure text { fill: var(--muted); font-size: 11px; font-family: var(--font-sans); }
.figure .grid-line { stroke: var(--line); }
.figure .base { stroke: var(--muted); stroke-opacity: 0.45; }
.s1 { --c: var(--chart-1); } .s2 { --c: var(--chart-2); } .s3 { --c: var(--chart-3); }
.s4 { --c: var(--chart-4); } .s5 { --c: var(--chart-5); } .s6 { --c: var(--chart-6); }
.figure .bar, .figure .dot { fill: var(--c); }
.figure .ring { fill: none; stroke: var(--c); stroke-width: 30; }
.figure .dot { fill-opacity: 0.8; }
.figure .line { fill: none; stroke: var(--c); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.figure .area { fill: var(--c); fill-opacity: 0.14; }
.figure .track { fill: none; stroke: var(--line); stroke-width: 18; }
.figure .meter { fill: none; stroke: var(--c); stroke-width: 18; stroke-linecap: round; }
.figure .total { fill: var(--ink); font-size: 22px; font-weight: 600; }
.figure .value { fill: var(--ink); font-size: 12px; }
.legend { list-style: none; display: flex; flex-wrap: wrap; gap: 6px 14px; padding: 0; margin: 10px 0 0; font-size: 13px; color: var(--muted); }
.legend li { display: flex; align-items: center; gap: 6px; min-width: 0; }
.legend i { width: 10px; height: 10px; border-radius: 3px; background: var(--c); flex: none; }
.legend b { color: var(--ink); font-weight: 600; margin-inline-start: auto; padding-inline-start: 12px; }
.pie { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 28px; }
.pie svg { width: 200px; max-width: 100%; flex: none; }
.pie .legend { flex: 0 1 360px; flex-direction: column; flex-wrap: nowrap; margin: 0; }
.chart-data { position: absolute; inset-block-start: 0; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 600px) {
  .chart-art.scaled { display: none; }
  .chart-art.scaled + .chart-data { position: static; width: 100%; height: auto; overflow: visible; clip-path: none; white-space: normal; }
}
`;

function escapeText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const compactNumber = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const fullNumber = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 15 });

function withUnit(text: string, unit: string): string {
  return unit === "" ? text : `${text} ${unit}`;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function seriesClass(index: number): string {
  return `s${(index % SERIES_COLORS) + 1}`;
}

function cellText(cell: ChatChartCell | undefined): string {
  if (cell === null || cell === undefined) return "";
  return typeof cell === "number" ? fullNumber.format(cell) : cell;
}

function numberCell(cell: ChatChartCell | undefined): number | null {
  return typeof cell === "number" && Number.isFinite(cell) ? cell : null;
}

function tooltip(text: string): string {
  return `<title>${escapeText(text)}</title>`;
}

function niceStep(range: number, count: number): number {
  const raw = range / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const factor = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return factor * magnitude;
}

type ValueScale = Readonly<{ ticks: readonly number[]; min: number; max: number }>;

function valueScale(values: readonly number[], includeZero: boolean): ValueScale {
  const finite = values.filter((value) => Number.isFinite(value));
  let low = Math.min(...finite, ...(includeZero ? [0] : []));
  let high = Math.max(...finite, ...(includeZero ? [0] : []));
  if (!Number.isFinite(low) || !Number.isFinite(high)) {
    low = 0;
    high = 1;
  }
  if (low === high) high = low + Math.max(1, Math.abs(low));
  const step = niceStep(high - low, 4);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const ticks: number[] = [];
  const count = Math.round((max - min) / step);
  if (!Number.isFinite(count) || count < 1 || count > 12 || min + step === min)
    return { ticks: [low, high], min: low, max: high };
  for (let index = 0; index <= count; index += 1) ticks.push(Number((min + index * step).toPrecision(15)));
  return { ticks, min, max };
}

function labelWidth(labels: readonly string[]): number {
  return Math.max(
    0,
    ...labels.map((label) =>
      Array.from(label).reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 11 : LABEL_CHARACTER_WIDTH), 0),
    ),
  );
}

function shownLabelIndexes(count: number, room: number, widest: number): Set<number> {
  const fit = Math.max(2, Math.min(MAX_X_LABELS, Math.floor(room / (widest + 12))));
  if (count <= fit) return new Set(Array.from({ length: count }, (_, index) => index));
  const step = (count - 1) / (fit - 1);
  return new Set(Array.from({ length: fit }, (_, index) => Math.round(index * step)));
}

function svgOpen(height: number): string {
  return `<svg viewBox="0 0 ${WIDTH} ${round(height)}" aria-hidden="true">`;
}

function legend(names: readonly string[]): string {
  if (names.length < 2) return "";
  const items = names.map((name, index) => `<li class="${seriesClass(index)}"><i></i>${escapeText(name)}</li>`);
  return `<ul class="legend">${items.join("")}</ul>`;
}

function yAxis(scale: ValueScale, left: number, right: number, y: (value: number) => number, unit: string): string {
  return scale.ticks
    .map((tick) => {
      const position = round(y(tick));
      const text = escapeText(withUnit(compactNumber.format(tick), tick === scale.max ? unit : ""));
      const lineClass = tick === 0 ? "base" : "grid-line";
      return `<line class="${lineClass}" x1="${left}" x2="${right}" y1="${position}" y2="${position}"/><text x="${left - 6}" y="${position}" dy="0.32em" text-anchor="end">${text}</text>`;
    })
    .join("");
}

function xLabels(labels: readonly string[], x: (index: number) => number, left: number, right: number): string {
  const shown = shownLabelIndexes(labels.length, right - left, labelWidth(labels));
  const baseline = PAD_TOP + PLOT_HEIGHT + 18;
  return labels
    .map((label, index) => {
      if (!shown.has(index)) return "";
      const anchor =
        labels.length > 1 && index === 0
          ? "start"
          : index === labels.length - 1 && labels.length > 1
            ? "end"
            : "middle";
      const position = labels.length === 1 ? (left + right) / 2 : x(index);
      return `<text x="${round(position)}" y="${baseline}" text-anchor="${anchor}">${escapeText(label)}</text>`;
    })
    .join("");
}

function categoryLayout(spec: ChatChartSpec) {
  const labels = spec.rows.map((row) => cellText(row[0]));
  const series = spec.columns.slice(1);
  const values = spec.rows.map((row) => series.map((_, index) => numberCell(row[index + 1])));
  return { labels, series, values };
}

function plotLeft(scale: ValueScale, unit: string): number {
  const widest = Math.max(...scale.ticks.map((tick) => withUnit(compactNumber.format(tick), unit).length));
  return Math.ceil(widest * LABEL_CHARACTER_WIDTH) + 12;
}

function lineChart(spec: ChatChartSpec, area: boolean): string {
  const { labels, series, values } = categoryLayout(spec);
  const stacked = area && spec.stacked;
  const totals = values.map((row) => {
    if (!stacked) return row;
    let sum = 0;
    return row.map((value) => {
      sum += value ?? 0;
      return sum;
    });
  });
  const scale = valueScale(
    totals.flat().filter((value): value is number => value !== null),
    area,
  );
  const left = plotLeft(scale, spec.unit);
  const right = WIDTH - 8;
  const x = (index: number) =>
    labels.length < 2 ? (left + right) / 2 : left + ((right - left) * index) / (labels.length - 1);
  const y = (value: number) => PAD_TOP + PLOT_HEIGHT - ((value - scale.min) / (scale.max - scale.min)) * PLOT_HEIGHT;
  const marks = series
    .map((name, seriesIndex) => {
      const runs: { index: number; value: number }[][] = [[]];
      for (const [index, row] of totals.entries()) {
        const value = row[seriesIndex];
        if (value === null || value === undefined) {
          if ((runs.at(-1)?.length ?? 0) > 0) runs.push([]);
          continue;
        }
        runs.at(-1)?.push({ index, value });
      }
      const shapes = runs
        .filter((run) => run.length > 0)
        .map((run) => {
          const points = run.map((point) => `${round(x(point.index))},${round(y(point.value))}`);
          const below =
            stacked && seriesIndex > 0
              ? run.map((point) => totals[point.index]?.[seriesIndex - 1] ?? 0)
              : run.map(() => Math.max(scale.min, 0));
          const floor = run.map((point, index) => `${round(x(point.index))},${round(y(below[index] ?? 0))}`).reverse();
          const fill = area ? `<polygon class="area" points="${[...points, ...floor].join(" ")}"/>` : "";
          const dot =
            run.length === 1 && run[0]
              ? `<circle class="dot" r="3" cx="${round(x(run[0].index))}" cy="${round(y(run[0].value))}"/>`
              : "";
          return `${fill}<polyline class="line" points="${points.join(" ")}"/>${dot}`;
        })
        .join("");
      const tips = values
        .map((row, index) => {
          const value = row[seriesIndex];
          if (value === null || value === undefined || labels.length > 120) return "";
          return `<circle cx="${round(x(index))}" cy="${round(y(totals[index]?.[seriesIndex] ?? value))}" r="6" fill="transparent">${tooltip(`${labels[index] ?? ""} · ${name}: ${withUnit(fullNumber.format(value), spec.unit)}`)}</circle>`;
        })
        .join("");
      return `<g class="${seriesClass(seriesIndex)}">${shapes}${tips}</g>`;
    })
    .join("");
  const height = PAD_TOP + PLOT_HEIGHT + PAD_BOTTOM;
  return `${svgOpen(height)}${yAxis(scale, left, right, y, spec.unit)}${marks}${xLabels(labels, x, left, right)}</svg>${legend(series)}`;
}

function verticalBars(spec: ChatChartSpec): string {
  const { labels, series, values } = categoryLayout(spec);
  const stackEnds = values.map((row) => {
    let up = 0;
    let down = 0;
    return row.map((value) => {
      const amount = value ?? 0;
      const start = amount >= 0 ? up : down;
      if (amount >= 0) up += amount;
      else down += amount;
      return { start, end: start + amount };
    });
  });
  const extents = spec.stacked
    ? stackEnds.flat().flatMap((bar) => [bar.start, bar.end])
    : values.flat().filter((value): value is number => value !== null);
  const scale = valueScale(extents, true);
  const left = plotLeft(scale, spec.unit);
  const right = WIDTH - 8;
  const band = (right - left) / Math.max(1, labels.length);
  const group = band * 0.72;
  const barWidth = spec.stacked ? group : group / Math.max(1, series.length);
  const x = (index: number) => left + band * index + band / 2;
  const y = (value: number) => PAD_TOP + PLOT_HEIGHT - ((value - scale.min) / (scale.max - scale.min)) * PLOT_HEIGHT;
  const bars = values
    .flatMap((row, index) =>
      row.map((value, seriesIndex) => {
        if (value === null) return "";
        const stack = stackEnds[index]?.[seriesIndex];
        const from = spec.stacked && stack ? stack.start : 0;
        const to = spec.stacked && stack ? stack.end : value;
        const top = Math.min(y(from), y(to));
        const height = Math.max(Math.abs(y(from) - y(to)), value === 0 ? 0 : 1);
        const start = spec.stacked ? x(index) - group / 2 : x(index) - group / 2 + barWidth * seriesIndex;
        const tip = tooltip(
          `${labels[index] ?? ""}${series.length > 1 ? ` · ${series[seriesIndex] ?? ""}` : ""}: ${withUnit(fullNumber.format(value), spec.unit)}`,
        );
        return `<rect class="bar ${seriesClass(seriesIndex)}" x="${round(start)}" y="${round(top)}" width="${round(Math.max(barWidth - 1, 1))}" height="${round(height)}" rx="2">${tip}</rect>`;
      }),
    )
    .join("");
  const height = PAD_TOP + PLOT_HEIGHT + PAD_BOTTOM;
  const shown = shownLabelIndexes(labels.length, right - left, labelWidth(labels));
  const baseline = PAD_TOP + PLOT_HEIGHT + 18;
  const names = labels
    .map((label, index) =>
      shown.has(index)
        ? `<text x="${round(x(index))}" y="${baseline}" text-anchor="middle">${escapeText(label)}</text>`
        : "",
    )
    .join("");
  return `${svgOpen(height)}${yAxis(scale, left, right, y, spec.unit)}${bars}${names}</svg>${legend(series)}`;
}

function horizontalBars(spec: ChatChartSpec): string {
  const { labels, series, values } = categoryLayout(spec);
  const totals = values.map((row) =>
    spec.stacked
      ? row.reduce<number>((sum, value) => sum + Math.max(value ?? 0, 0), 0)
      : Math.max(0, ...row.map((value) => value ?? 0)),
  );
  const max = Math.max(1, ...totals);
  const labelRoom = Math.min(MAX_HORIZONTAL_LABEL, labelWidth(labels) + 8);
  const valueRoom = labelWidth(totals.map((total) => withUnit(compactNumber.format(total), spec.unit))) + 10;
  const left = labelRoom + 4;
  const right = WIDTH - valueRoom;
  const rowHeight =
    spec.stacked || series.length === 1 ? HORIZONTAL_ROW : Math.max(HORIZONTAL_ROW, series.length * 10 + 8);
  const rows = values
    .map((row, index) => {
      const top = index * rowHeight + 4;
      const label = `<text x="${labelRoom}" y="${top + rowHeight / 2 - 2}" dy="0.32em" text-anchor="end">${escapeText(labels[index] ?? "")}</text>`;
      let start = left;
      const thickness = spec.stacked || series.length === 1 ? rowHeight - 10 : (rowHeight - 8) / series.length;
      const bars = row
        .map((value, seriesIndex) => {
          if (value === null || value <= 0) return "";
          const width = ((right - left) * value) / max;
          const x = spec.stacked ? start : left;
          const y = spec.stacked || series.length === 1 ? top : top + thickness * seriesIndex;
          if (spec.stacked) start += width;
          const tip = tooltip(
            `${labels[index] ?? ""}${series.length > 1 ? ` · ${series[seriesIndex] ?? ""}` : ""}: ${withUnit(fullNumber.format(value), spec.unit)}`,
          );
          return `<rect class="bar ${seriesClass(seriesIndex)}" x="${round(x)}" y="${round(y)}" width="${round(Math.max(width, 1))}" height="${round(Math.max(thickness - 1, 2))}" rx="2">${tip}</rect>`;
        })
        .join("");
      const total = totals[index] ?? 0;
      const end = left + ((right - left) * total) / max;
      const amount = `<text class="value" x="${round(end + 6)}" y="${top + rowHeight / 2 - 2}" dy="0.32em">${escapeText(withUnit(compactNumber.format(total), spec.unit))}</text>`;
      return `${label}${bars}${amount}`;
    })
    .join("");
  const height = values.length * rowHeight + 8;
  return `${svgOpen(height)}<line class="base" x1="${left}" x2="${left}" y1="0" y2="${height - 4}"/>${rows}</svg>${legend(series)}`;
}

function arcPath(cx: number, cy: number, radius: number, start: number, end: number): string {
  const sweep = end - start;
  const large = sweep > Math.PI ? 1 : 0;
  const from = { x: cx + radius * Math.cos(start), y: cy + radius * Math.sin(start) };
  const to = { x: cx + radius * Math.cos(end), y: cy + radius * Math.sin(end) };
  return `M${round(from.x)} ${round(from.y)} A${radius} ${radius} 0 ${large} 1 ${round(to.x)} ${round(to.y)}`;
}

function pieChart(spec: ChatChartSpec): string | null {
  const slices = spec.rows
    .map((row) => ({ label: cellText(row[0]), value: numberCell(row[1]) ?? 0 }))
    .filter((slice) => slice.value > 0);
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  if (total <= 0) return null;
  const size = 200;
  const center = size / 2;
  const radius = 80;
  let angle = -Math.PI / 2;
  const paths = slices
    .map((slice, index) => {
      const sweep = (slice.value / total) * Math.PI * 2;
      const tip = tooltip(`${slice.label}: ${withUnit(fullNumber.format(slice.value), spec.unit)}`);
      if (slices.length === 1) {
        return `<circle class="ring ${seriesClass(index)}" cx="${center}" cy="${center}" r="${radius}">${tip}</circle>`;
      }
      const path = arcPath(center, center, radius, angle, angle + sweep);
      angle += sweep;
      return `<path class="ring ${seriesClass(index)}" d="${path}">${tip}</path>`;
    })
    .join("");
  const totalText = escapeText(compactNumber.format(total));
  const unitText =
    spec.unit === ""
      ? ""
      : `<text x="${center}" y="${center + 20}" text-anchor="middle">${escapeText(spec.unit)}</text>`;
  const svg = `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${paths}<text class="total" x="${center}" y="${center}" dy="0.32em" text-anchor="middle">${totalText}</text>${unitText}</svg>`;
  const items = slices
    .map((slice, index) => {
      const share = Math.round((slice.value / total) * 1000) / 10;
      return `<li class="${seriesClass(index)}"><i></i>${escapeText(slice.label)}<b>${escapeText(withUnit(fullNumber.format(slice.value), spec.unit))} · ${share}%</b></li>`;
    })
    .join("");
  return `<div class="pie">${svg}<ul class="legend">${items}</ul></div>`;
}

function funnelChart(spec: ChatChartSpec): string {
  const steps = spec.rows.map((row) => ({ label: cellText(row[0]), value: Math.max(numberCell(row[1]) ?? 0, 0) }));
  const max = Math.max(1, ...steps.map((step) => step.value));
  const first = steps[0]?.value ?? 0;
  const labelRoom = Math.min(MAX_HORIZONTAL_LABEL, labelWidth(steps.map((step) => step.label)) + 8);
  const valueRoom = 120;
  const room = WIDTH - labelRoom - valueRoom - 16;
  const middle = labelRoom + 8 + room / 2;
  const rowHeight = 34;
  const rows = steps
    .map((step, index) => {
      const width = Math.max((room * step.value) / max, 2);
      const top = index * rowHeight;
      const share = first > 0 && index > 0 ? ` · ${Math.round((step.value / first) * 1000) / 10}%` : "";
      const tip = tooltip(`${step.label}: ${withUnit(fullNumber.format(step.value), spec.unit)}`);
      return `<text x="${labelRoom}" y="${top + rowHeight / 2}" dy="0.32em" text-anchor="end">${escapeText(step.label)}</text><rect class="bar s1" x="${round(middle - width / 2)}" y="${top + 3}" width="${round(width)}" height="${rowHeight - 6}" rx="4" fill-opacity="${round(1 - index * (0.5 / Math.max(1, steps.length - 1)))}">${tip}</rect><text class="value" x="${WIDTH - valueRoom + 4}" y="${top + rowHeight / 2}" dy="0.32em">${escapeText(withUnit(compactNumber.format(step.value), spec.unit) + share)}</text>`;
    })
    .join("");
  return `${svgOpen(steps.length * rowHeight)}${rows}</svg>`;
}

function gaugeChart(spec: ChatChartSpec): string {
  const row = spec.rows[0] ?? [];
  const value = numberCell(row[0]) ?? 0;
  const max = numberCell(row[1]) ?? 100;
  const share = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const cx = WIDTH / 2;
  const cy = 130;
  const radius = 110;
  const track = arcPath(cx, cy, radius, Math.PI, Math.PI * 2);
  const meter =
    share > 0
      ? `<path class="meter s1" d="${arcPath(cx, cy, radius, Math.PI, Math.PI + Math.PI * Math.max(share, 0.005))}"/>`
      : "";
  const text = escapeText(withUnit(fullNumber.format(value), spec.unit));
  const limit = escapeText(`${fullNumber.format(0)} – ${fullNumber.format(max)}`);
  return `${svgOpen(160)}<path class="track" d="${track}"/>${meter}<text class="total" x="${cx}" y="${cy - 14}" text-anchor="middle">${text}</text><text x="${cx}" y="${cy + 18}" text-anchor="middle">${limit}</text></svg>`;
}

function scatterChart(spec: ChatChartSpec): string {
  const points = spec.rows
    .map((row) => ({ x: numberCell(row[0]), y: numberCell(row[1]), label: cellText(row[2]) }))
    .filter((point): point is { x: number; y: number; label: string } => point.x !== null && point.y !== null);
  const xs = valueScale(
    points.map((point) => point.x),
    false,
  );
  const ys = valueScale(
    points.map((point) => point.y),
    false,
  );
  const left = plotLeft(ys, spec.unit);
  const right = WIDTH - 12;
  const x = (value: number) => left + ((value - xs.min) / (xs.max - xs.min)) * (right - left);
  const y = (value: number) => PAD_TOP + PLOT_HEIGHT - ((value - ys.min) / (ys.max - ys.min)) * PLOT_HEIGHT;
  const dots = points
    .map((point) => {
      const name = point.label === "" ? "" : `${point.label}: `;
      return `<circle class="dot s1" cx="${round(x(point.x))}" cy="${round(y(point.y))}" r="4">${tooltip(`${name}${fullNumber.format(point.x)}, ${withUnit(fullNumber.format(point.y), spec.unit)}`)}</circle>`;
    })
    .join("");
  const baseline = PAD_TOP + PLOT_HEIGHT + 18;
  const xTicks = xs.ticks
    .map(
      (tick) =>
        `<text x="${round(x(tick))}" y="${baseline}" text-anchor="middle">${escapeText(compactNumber.format(tick))}</text>`,
    )
    .join("");
  const names = spec.columns.filter((name) => name !== "");
  const axisNames =
    names.length >= 2
      ? `<ul class="legend"><li>${escapeText(names[0] ?? "")} → ${escapeText(names[1] ?? "")}</li></ul>`
      : "";
  return `${svgOpen(PAD_TOP + PLOT_HEIGHT + PAD_BOTTOM)}${yAxis(ys, left, right, y, spec.unit)}${dots}${xTicks}</svg>${axisNames}`;
}

function dataTable(spec: ChatChartSpec): string {
  const hasHeader = spec.columns.some((name) => name !== "");
  const header = hasHeader
    ? `<thead><tr>${spec.columns.map((name) => `<th>${escapeText(name)}</th>`).join("")}</tr></thead>`
    : "";
  const body = spec.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeText(cellText(cell))}</td>`).join("")}</tr>`)
    .join("");
  return `<table>${header}<tbody>${body}</tbody></table>`;
}

function chartArt(spec: ChatChartSpec): string | null {
  const numbers = spec.rows.flat().filter((cell): cell is number => typeof cell === "number");
  if (numbers.some((value) => Math.abs(value) > Number.MAX_SAFE_INTEGER || (value !== 0 && Math.abs(value) < 0.001)))
    return null;
  if (spec.unit.length > 16 || (spec.type === "pie" && spec.unit.length > 10)) return null;
  if ((spec.type === "pie" || spec.type === "funnel") && numbers.some((value) => value < 0)) return null;
  if (spec.type === "bar" || spec.type === "line" || spec.type === "area" || spec.type === "funnel") {
    const widest = labelWidth(spec.rows.map((row) => cellText(row[0])));
    if (widest > MAX_HORIZONTAL_LABEL - 8) return null;
  }
  switch (spec.type) {
    case "line":
      return lineChart(spec, false);
    case "area":
      return lineChart(spec, true);
    case "bar":
      return spec.horizontal && numbers.every((value) => value >= 0) ? horizontalBars(spec) : verticalBars(spec);
    case "pie":
      return pieChart(spec);
    case "funnel":
      return funnelChart(spec);
    case "gauge":
      return gaugeChart(spec);
    case "scatter":
      return scatterChart(spec);
    default:
      return null;
  }
}

function chartBody(spec: ChatChartSpec): string {
  const art = chartArt(spec);
  if (art === null) return dataTable(spec);
  const scaled = spec.type === "pie" ? "" : " scaled";
  return `<div class="chart-art${scaled}">${art}</div><div class="chart-data">${dataTable(spec)}</div>`;
}

export function staticChartHtml(source: string, language: string | undefined): string | null {
  const spec = parseChatChart(source, language);
  if (spec === null) return null;
  const caption = spec.title === "" ? "" : `<figcaption>${escapeText(spec.title)}</figcaption>`;
  return `<figure class="figure">${caption}${chartBody(spec)}</figure>`;
}
