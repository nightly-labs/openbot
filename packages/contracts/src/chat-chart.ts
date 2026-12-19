import { type ChatChartPresentation, chatChartPresentation, TRUE_VALUE } from "./chat-chart-presentation";

export const CHAT_CHART_LANGUAGE = "chart";

export const CHAT_CHART_TYPES = [
  "line",
  "area",
  "bar",
  "pie",
  "radar",
  "funnel",
  "scatter",
  "heatmap",
  "sankey",
  "gauge",
  "candlestick",
  "gantt",
] as const;

export type ChatChartType = (typeof CHAT_CHART_TYPES)[number];

export type ChatChartCell = string | number | null;

export type ChatChartRow = readonly ChatChartCell[];

export type ChatChartSpec = ChatChartPresentation &
  Readonly<{
    type: ChatChartType;
    title: string;
    unit: string;
    stacked: boolean;
    horizontal: boolean;
    columns: readonly string[];
    rows: readonly ChatChartRow[];
  }>;

export function chatChartHeading({ title, unit }: Pick<ChatChartSpec, "title" | "unit">, fallback = ""): string {
  const heading = title || fallback;
  if (!heading) return unit;
  if (!unit || heading.split(/[\s()[\]·]+/u).includes(unit)) return heading;
  return `${heading} · ${unit}`;
}

export function chatChartRowNote(spec: ChatChartSpec, index: number, forecastLabel: string): string {
  const notes = spec.markers?.filter((marker) => marker.row === index).map((marker) => marker.label) ?? [];
  if (spec.forecastAfter !== undefined && index > spec.forecastAfter) notes.unshift(forecastLabel);
  return notes.join(" · ");
}

export function chatChartReferences(spec: ChatChartSpec, format: (value: number) => string) {
  const { target, range } = spec;
  return {
    target: target ? [target.label, format(target.value)].filter(Boolean).join(" · ") : "",
    range: range ? [range.label, `${format(range.from)}–${format(range.to)}`].filter(Boolean).join(" · ") : "",
  };
}

export function chatChartReferenceText(spec: ChatChartSpec, format: (value: number) => string): string {
  const { target, range } = chatChartReferences(spec, format);
  return [target, range].filter(Boolean).join(" · ");
}

export const CHAT_CHART_MAX_SOURCE = 200_000;
export const CHAT_CHART_MAX_ROWS = 5_000;
export const CHAT_CHART_MAX_SERIES = 8;
export const CHAT_CHART_MAX_DAYS = 3_660;

type ColumnKind = "label" | "number" | "optionalNumber" | "date";

type ColumnRule = Readonly<{ required: readonly ColumnKind[]; optional?: readonly ColumnKind[]; repeat?: ColumnKind }>;

const SERIES_RULE: ColumnRule = { required: ["label", "optionalNumber"], repeat: "optionalNumber" };

const COLUMN_RULES: Readonly<Record<ChatChartType, ColumnRule>> = {
  line: SERIES_RULE,
  area: SERIES_RULE,
  bar: SERIES_RULE,
  radar: SERIES_RULE,
  pie: { required: ["label", "number"] },
  funnel: { required: ["label", "number"] },
  scatter: { required: ["number", "number"], optional: ["label"] },
  heatmap: { required: ["date", "number"] },
  sankey: { required: ["label", "label", "number"] },
  gauge: { required: ["number"], optional: ["number"] },
  candlestick: { required: ["label", "number", "number", "number", "number"], optional: ["number"] },
  gantt: { required: ["label", "date", "date"], optional: ["label"] },
};

const MIN_ROWS: Readonly<Partial<Record<ChatChartType, number>>> = { radar: 3 };

const DATE_COLUMNS: Readonly<Partial<Record<ChatChartType, readonly number[]>>> = { heatmap: [0], gantt: [1, 2] };

const HEADERLESS_TYPES: ReadonlySet<ChatChartType> = new Set(["scatter", "heatmap", "sankey", "candlestick", "gantt"]);

const DAY_MS = 86_400_000;

const OPTION_LINE = /^(type|title|unit|stacked|horizontal)\s*:\s*(.*)$/iu;
const UNKNOWN_OPTION_LINE = /^[a-z][\w -]*:[^,]*$/iu;
const TYPE_OPTION_VALUE = /^(\s*type\s*:\s*)\S+/iu;
const DATE_TEXT = /^\d{4}-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?)?$/u;
const DATE_TIME_SPACE = /^(\d{4}-\d{2}-\d{2}) (?=\d)/u;
const NUMBER_SPACING = /[\s_]/gu;
const CURRENCY_PREFIX = /^([-+]?)[$€£¥]/u;
const PERCENT_SUFFIX = /%$/u;
const GROUPED_NUMBER = /^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/u;
const MISSING_VALUE = /^(-|—|n\/?a|null|none)$/iu;

const CHAT_CHART_TYPE_ALIASES: ReadonlyMap<string, ChatChartType> = new Map([
  ["donut", "pie"],
  ["doughnut", "pie"],
]);

function isChatChartType(value: string): value is ChatChartType {
  return CHAT_CHART_TYPES.some((type) => type === value);
}

function chatChartTypeNamed(name: string): ChatChartType | undefined {
  const word = name.toLowerCase();
  return isChatChartType(word) ? word : CHAT_CHART_TYPE_ALIASES.get(word);
}

function fenceWord(language: string | undefined): string {
  return language?.trim().split(/\s+/u)[0]?.toLowerCase() ?? "";
}

export function chatChartFenceType(language: string | undefined): ChatChartType | undefined {
  return chatChartTypeNamed(fenceWord(language));
}

export function isChatChartLanguage(language: string | undefined): boolean {
  return fenceWord(language) === CHAT_CHART_LANGUAGE || chatChartFenceType(language) !== undefined;
}

export function chatChartSource(text: string, language: string | undefined): string {
  const fenceType = chatChartFenceType(language);
  return fenceType ? `type: ${fenceType}\n${text}` : text;
}

export function canonicalChatChartSource(source: string): string {
  const lines = source.split("\n");
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    if (trimmed === "") continue;
    const match = OPTION_LINE.exec(trimmed);
    if (!match) {
      if (UNKNOWN_OPTION_LINE.test(trimmed)) continue;
      break;
    }
    if (match[1]?.toLowerCase() !== "type") continue;
    const alias = CHAT_CHART_TYPE_ALIASES.get(match[2]?.trim().toLowerCase() ?? "");
    if (alias) lines[index] = line.replace(TYPE_OPTION_VALUE, `$1${alias}`);
  }
  return lines.join("\n");
}

function isChatChartDate(value: string): boolean {
  return DATE_TEXT.test(value) && Number.isFinite(Date.parse(value));
}

function splitCsvLine(line: string): string[] | null {
  if (!line.includes('"')) return line.split(",").map((cell) => cell.trim());
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  let wasQuoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line.charAt(index);
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell.trim() === "" && !wasQuoted) {
      quoted = true;
      wasQuoted = true;
      cell = "";
    } else if (char === ",") {
      cells.push(wasQuoted ? cell : cell.trim());
      cell = "";
      wasQuoted = false;
    } else if (!wasQuoted) {
      cell += char;
    } else if (char.trim() !== "") {
      return null;
    }
  }
  if (quoted) return null;
  cells.push(wasQuoted ? cell : cell.trim());
  return cells;
}

export function normalizeChatChartDate(text: string): string | undefined {
  const date = text.replace(DATE_TIME_SPACE, "$1T");
  return isChatChartDate(date) ? date : undefined;
}

function numberText(text: string): string | undefined {
  const plain = text.replace(NUMBER_SPACING, "").replace(CURRENCY_PREFIX, "$1").replace(PERCENT_SUFFIX, "");
  if (!plain.includes(",")) return plain;
  return GROUPED_NUMBER.test(plain) ? plain.replaceAll(",", "") : undefined;
}

function parseNumber(text: string): number | null | undefined {
  if (text === "") return null;
  const direct = Number(text);
  if (Number.isFinite(direct)) return text.trim() === "" ? undefined : direct;
  if (MISSING_VALUE.test(text)) return null;
  const plain = numberText(text);
  if (plain === undefined || plain === "") return undefined;
  const value = Number(plain);
  return Number.isFinite(value) ? value : undefined;
}

function daySpan(rows: readonly ChatChartRow[], columns: readonly number[]): number {
  const times = rows.flatMap((row) => columns.map((index) => Date.parse(String(row[index]))));
  return (Math.max(...times) - Math.min(...times)) / DAY_MS;
}

function columnKinds(rule: ColumnRule, count: number): ColumnKind[] | null {
  const required = rule.required.length;
  const optional = rule.optional?.length ?? 0;
  if (count < required) return null;
  if (rule.repeat) {
    if (count - 1 > CHAT_CHART_MAX_SERIES) return null;
    return Array.from({ length: count }, (_, index) => rule.required[index] ?? rule.repeat ?? "label");
  }
  if (count > required + optional) return null;
  return [...rule.required, ...(rule.optional ?? [])].slice(0, count);
}

function parseCell(text: string, kind: ColumnKind): ChatChartCell | undefined {
  switch (kind) {
    case "label":
      return text === "" ? undefined : text;
    case "date":
      return normalizeChatChartDate(text);
    case "number": {
      const value = parseNumber(text);
      return value === null ? undefined : value;
    }
    case "optionalNumber":
      return parseNumber(text);
  }
}

function withoutGaugeLabel(table: readonly (readonly string[])[], options: Options): readonly (readonly string[])[] {
  const row = table[1];
  if (table.length !== 2 || !row || row.length < 2 || parseNumber(row[0] ?? "") !== undefined) return table;
  const label = row[0] ?? "";
  if (options.title === "") options.title = label;
  const [header = [], ...body] = table.map((cells) => cells.slice(1));
  return [[label, ...header.slice(1)], ...body];
}

function isDataRow(cells: readonly string[], kinds: readonly ColumnKind[]): boolean {
  return kinds.every((kind, index) => parseCell(cells[index] ?? "", kind) !== undefined);
}

function splitHeader(
  table: readonly (readonly string[])[],
  type: ChatChartType,
): { header: readonly string[]; body: readonly (readonly string[])[] } | null {
  const first = table[0];
  if (!first) return null;
  const kinds = columnKinds(COLUMN_RULES[type], first.length);
  if (kinds && HEADERLESS_TYPES.has(type) && isDataRow(first, kinds)) {
    return { header: first.map(() => ""), body: table };
  }
  if (first.some((name) => name === "")) return null;
  return { header: first, body: table.slice(1) };
}

type Options = { type: ChatChartType | undefined; title: string; unit: string; stacked: boolean; horizontal: boolean };

export function parseChatChart(source: string, language?: string): ChatChartSpec | null {
  if (source.length > CHAT_CHART_MAX_SOURCE) return null;
  const lines = source
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const options: Options = {
    type: chatChartFenceType(language),
    title: "",
    unit: "",
    stacked: false,
    horizontal: false,
  };
  let start = 0;
  for (; start < lines.length; start += 1) {
    const line = lines[start] ?? "";
    const match = OPTION_LINE.exec(line);
    if (!match) {
      if (UNKNOWN_OPTION_LINE.test(line)) continue;
      break;
    }
    const key = match[1]?.toLowerCase();
    const value = match[2]?.trim() ?? "";
    if (key === "type") {
      const type = chatChartTypeNamed(value);
      if (!type) return null;
      options.type = type;
    } else if (key === "title") options.title = value;
    else if (key === "unit") options.unit = value;
    else if (key === "stacked") options.stacked = TRUE_VALUE.test(value);
    else if (key === "horizontal") options.horizontal = TRUE_VALUE.test(value);
  }
  const type = options.type;
  if (!type) return null;
  if (lines.length - start - 1 > CHAT_CHART_MAX_ROWS) return null;
  const parsedLines: (readonly string[])[] = [];
  for (const line of lines.slice(start)) {
    const cells = splitCsvLine(line);
    if (!cells) return null;
    parsedLines.push(cells);
  }
  const table = type === "gauge" ? withoutGaugeLabel(parsedLines, options) : parsedLines;
  const split = splitHeader(table, type);
  if (!split) return null;
  const { header, body } = split;
  const kinds = columnKinds(COLUMN_RULES[type], header.length);
  if (!kinds) return null;
  if (body.length === 0 || body.length > CHAT_CHART_MAX_ROWS) return null;
  if (body.length < (MIN_ROWS[type] ?? 1)) return null;
  if (type === "gauge" && body.length !== 1) return null;
  const rows: ChatChartRow[] = [];
  for (const cells of body) {
    if (cells.length !== header.length) return null;
    const row: ChatChartCell[] = [];
    for (const [index, kind] of kinds.entries()) {
      const cell = parseCell(cells[index] ?? "", kind);
      if (cell === undefined) return null;
      row.push(cell);
    }
    rows.push(row);
  }
  const dateColumns = DATE_COLUMNS[type];
  if (dateColumns && daySpan(rows, dateColumns) > CHAT_CHART_MAX_DAYS) return null;
  return {
    type,
    title: options.title,
    unit: options.unit,
    stacked: options.stacked,
    horizontal: options.horizontal,
    columns: header,
    rows,
    ...chatChartPresentation(lines.slice(0, start), {
      type,
      rows,
      stacked: options.stacked,
      horizontal: options.horizontal,
    }),
  };
}
