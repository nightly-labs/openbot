import {
  type ChatChartCell,
  type ChatChartSpec,
  type ChatChartType,
  chatChartFenceType,
  isChatChartLanguage,
  parseChatChart,
} from "@openbot/contracts/chat-chart";
import type { Token, Tokens } from "marked";

type CellAlign = Tokens.TableCell["align"];

type FormatNumber = (value: number) => string;

const SCROLLED_CHART_TYPES: ReadonlySet<ChatChartType> = new Set(["heatmap", "gantt"]);

export function chatChartScrolls(type: ChatChartType): boolean {
  return SCROLLED_CHART_TYPES.has(type);
}

const CLOSED_FENCE = /\n[ \t]*(`{3,}|~{3,})[ \t]*$/u;

function isCode(token: Token): token is Tokens.Code {
  return token.type === "code";
}

const parsedCharts = new WeakMap<Tokens.Code, ChatChartSpec | null>();

export function closedChatChart(token: Token): ChatChartSpec | null {
  if (!isCode(token) || !isChatChartLanguage(token.lang) || !CLOSED_FENCE.test(token.raw.trimEnd())) return null;
  const known = parsedCharts.get(token);
  if (known !== undefined) return known;
  const spec = parseChatChart(chatChartSource(token.text, token.lang));
  parsedCharts.set(token, spec);
  return spec;
}

export function chatChartSource(text: string, language: string | undefined): string {
  const fenceType = chatChartFenceType(language);
  return fenceType ? `type: ${fenceType}\n${text}` : text;
}

function cellText(cell: ChatChartCell, formatNumber: FormatNumber): string {
  if (cell === null) return "";
  return typeof cell === "number" ? formatNumber(cell) : cell;
}

function textToken(text: string): Tokens.Text {
  return { type: "text", raw: text, text };
}

function tableCell(text: string, header: boolean, align: CellAlign): Tokens.TableCell {
  return { text, tokens: [textToken(text)], header, align };
}

function titleToken(title: string): Tokens.Paragraph {
  const strong: Tokens.Strong = { type: "strong", raw: `**${title}**`, text: title, tokens: [textToken(title)] };
  return { type: "paragraph", raw: title, text: title, tokens: [strong] };
}

export function chatChartTableTokens(spec: ChatChartSpec, raw: string, formatNumber: FormatNumber): Token[] {
  const table = chatChartTable(spec, raw, formatNumber);
  return spec.title === "" ? [table] : [titleToken(spec.title), table];
}

export function chatChartTable(spec: ChatChartSpec, raw: string, formatNumber: FormatNumber): Tokens.Table {
  const align = spec.columns.map(
    (_, index): CellAlign => (spec.rows.every((row) => typeof row[index] !== "string") ? "right" : null),
  );
  return {
    type: "table",
    raw,
    align,
    header: spec.columns.map((name, index) => tableCell(name, true, align[index] ?? null)),
    rows: spec.rows.map((row) =>
      row.map((cell, index) => tableCell(cellText(cell, formatNumber), false, align[index] ?? null)),
    ),
  };
}
