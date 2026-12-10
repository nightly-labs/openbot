import type { Token, Tokens } from "marked";
import { parseChatMarkdownDocument } from "./chat-markdown-parser";

const TABLE_DELIMITER = /^[\s|:-]*-[\s|:-]*$/u;
const recovered = new WeakMap<Token, Token[]>();

function isIndentedCode(token: Token): token is Tokens.Code {
  return token.type === "code" && token.codeBlockStyle === "indented";
}

function isHtmlBlock(token: Token): token is Tokens.HTML {
  return token.type === "html" && token.block === true;
}

function isTable(token: Token): token is Tokens.Table {
  return token.type === "table";
}

function soleTable(tokens: Token[]): Tokens.Table | undefined {
  const blocks = tokens.filter((token) => token.type !== "space");
  const [table] = blocks;
  return blocks.length === 1 && table && isTable(table) ? table : undefined;
}

function indentedTable(token: Tokens.Code): Token[] | undefined {
  const lines = token.text.split("\n").filter((line) => line.trim() !== "");
  if (!lines.every((line) => line.includes("|"))) return undefined;
  const table = soleTable(parseChatMarkdownDocument(token.text));
  return table && [{ ...table, raw: token.raw }];
}

function startsTable(lines: readonly string[], index: number): boolean {
  const header = lines[index];
  const delimiter = lines[index + 1];
  return header?.includes("|") === true && delimiter !== undefined && TABLE_DELIMITER.test(delimiter);
}

function tableAfterHtml(token: Tokens.HTML): Token[] | undefined {
  const lines = token.raw.split("\n");
  let head = "";
  for (const [index, line] of lines.entries()) {
    head += `${line}\n`;
    if (!startsTable(lines, index + 1)) continue;
    const rest = parseChatMarkdownDocument(token.raw.slice(head.length));
    const [table] = rest;
    if (!table || !isTable(table)) continue;
    return [{ ...token, raw: head, text: head }, ...withLooseTables(rest)];
  }
  return undefined;
}

function looseTable(token: Token): Token[] | undefined {
  if (isIndentedCode(token)) return indentedTable(token);
  if (isHtmlBlock(token) && token.raw.includes("|")) return tableAfterHtml(token);
  return undefined;
}

export function withLooseTables(tokens: Token[]): Token[] {
  if (!tokens.some((token) => isIndentedCode(token) || isHtmlBlock(token))) return tokens;
  let changed = false;
  const result = tokens.flatMap((token) => {
    if (!isIndentedCode(token) && !isHtmlBlock(token)) return [token];
    let replacement = recovered.get(token);
    if (!replacement) {
      replacement = looseTable(token) ?? [token];
      recovered.set(token, replacement);
    }
    if (replacement[0] !== token) changed = true;
    return replacement;
  });
  return changed ? result : tokens;
}
