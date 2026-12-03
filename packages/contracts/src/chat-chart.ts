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

export type ChatChartSpec = Readonly<{
  type: ChatChartType;
  title: string;
  unit: string;
  stacked: boolean;
  horizontal: boolean;
  columns: readonly string[];
  rows: readonly ChatChartRow[];
}>;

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

const DAY_MS = 86_400_000;

const OPTION_LINE = /^(type|title|unit|stacked|horizontal)\s*:\s*(.*)$/iu;
const TRUE_VALUE = /^(true|yes|1)$/iu;
const DATE_TEXT = /^\d{4}-\d{2}(-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?)?$/u;
const DATE_TIME_SPACE = /^(\d{4}-\d{2}-\d{2}) (?=\d)/u;
const NUMBER_SPACING = /[\s_]/gu;
const CURRENCY_PREFIX = /^([-+]?)[$€£¥]/u;
const PERCENT_SUFFIX = /%$/u;
const GROUPED_NUMBER = /^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/u;
const MISSING_VALUE = /^(-|—|n\/?a|null|none)$/iu;

function isChatChartType(value: string): value is ChatChartType {
  return CHAT_CHART_TYPES.some((type) => type === value);
}

export function isChatChartLanguage(language: string | undefined): boolean {
  return language?.trim().split(/\s+/u)[0]?.toLowerCase() === CHAT_CHART_LANGUAGE;
}

function isChatChartDate(value: string): boolean {
  return DATE_TEXT.test(value) && Number.isFinite(Date.parse(value));
}

function splitCsvLine(line: string): string[] | null {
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
  if (text === "" || MISSING_VALUE.test(text)) return null;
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

type Options = { type?: ChatChartType; title: string; unit: string; stacked: boolean; horizontal: boolean };

export function parseChatChart(source: string): ChatChartSpec | null {
  if (source.length > CHAT_CHART_MAX_SOURCE) return null;
  const lines = source
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const options: Options = { title: "", unit: "", stacked: false, horizontal: false };
  let start = 0;
  for (; start < lines.length; start += 1) {
    const match = OPTION_LINE.exec(lines[start] ?? "");
    if (!match) break;
    const key = match[1]?.toLowerCase();
    const value = match[2]?.trim() ?? "";
    if (key === "type") {
      const type = value.toLowerCase();
      if (!isChatChartType(type)) return null;
      options.type = type;
    } else if (key === "title") options.title = value;
    else if (key === "unit") options.unit = value;
    else if (key === "stacked") options.stacked = TRUE_VALUE.test(value);
    else if (key === "horizontal") options.horizontal = TRUE_VALUE.test(value);
  }
  const type = options.type;
  if (!type) return null;
  const header = splitCsvLine(lines[start] ?? "");
  if (!header || header.some((name) => name === "")) return null;
  const kinds = columnKinds(COLUMN_RULES[type], header.length);
  if (!kinds) return null;
  const body = lines.slice(start + 1);
  if (body.length === 0 || body.length > CHAT_CHART_MAX_ROWS) return null;
  if (body.length < (MIN_ROWS[type] ?? 1)) return null;
  if (type === "gauge" && body.length !== 1) return null;
  const rows: ChatChartRow[] = [];
  for (const line of body) {
    const cells = splitCsvLine(line);
    if (!cells || cells.length !== header.length) return null;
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
  };
}
