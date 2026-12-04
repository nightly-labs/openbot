import {
  type ChatChartCell,
  type ChatChartSpec,
  isChatChartLanguage,
  parseChatChart,
} from "@openbot/contracts/chat-chart";
import type { Token, Tokens } from "marked";

type CellAlign = Tokens.TableCell["align"];

type FormatNumber = (value: number) => string;

const CLOSED_FENCE = /\n[ \t]*(`{3,}|~{3,})[ \t]*$/u;

function isCode(token: Token): token is Tokens.Code {
  return token.type === "code";
}

export function closedChatChart(token: Token): ChatChartSpec | null {
  if (!isCode(token) || !isChatChartLanguage(token.lang) || !CLOSED_FENCE.test(token.raw.trimEnd())) return null;
  return parseChatChart(token.text, token.lang);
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

function chartTable(spec: ChatChartSpec, raw: string, formatNumber: FormatNumber): Tokens.Table {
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

export function withChatChartTables(tokens: Token[], formatNumber: FormatNumber): Token[] {
  if (!tokens.some((token) => closedChatChart(token) !== null)) return tokens;
  return tokens.flatMap((token) => {
    const spec = closedChatChart(token);
    if (!spec) return [token];
    const table = chartTable(spec, token.raw, formatNumber);
    return spec.title === "" ? [table] : [titleToken(spec.title), table];
  });
}
