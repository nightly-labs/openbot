import type { Token, Tokens, TokensList } from "marked";
import { parseChatMarkdownFragment } from "./chat-markdown-parser";

const TABLE_DELIMITER = /^[\s|:-]*-[\s|:-]*$/u;
const RAW_HTML_START = /^ {0,3}<(?:!--|\?|!\[CDATA\[|![a-z]|(?:pre|script|style|textarea)(?:[\s>]|$))/iu;
const recoveredTokens = new WeakMap<Token, Token[]>();
const recoveredLists = new WeakMap<Token[], Token[]>();

function isIndentedCode(token: Token): token is Tokens.Code {
  return token.type === "code" && token.codeBlockStyle === "indented";
}

function isHtmlBlock(token: Token): token is Tokens.HTML {
  return token.type === "html" && token.block === true;
}

function isTable(token: Token): token is Tokens.Table {
  return token.type === "table";
}

function tableWithRows(token: Token | undefined): token is Tokens.Table {
  return token !== undefined && isTable(token) && token.rows.length > 0;
}

function soleTable(tokens: Token[]): Tokens.Table | undefined {
  const blocks = tokens.filter((token) => token.type !== "space");
  const [table] = blocks;
  return blocks.length === 1 && tableWithRows(table) ? table : undefined;
}

function indentedTable(token: Tokens.Code, links: TokensList["links"]): Token[] | undefined {
  const lines = token.text.split("\n").filter((line) => line.trim() !== "");
  if (!lines.every((line) => line.includes("|"))) return undefined;
  const table = soleTable(parseChatMarkdownFragment(token.text, links));
  return table && [{ ...table, raw: token.raw }];
}

function startsTable(lines: readonly string[], index: number): boolean {
  const header = lines[index];
  const delimiter = lines[index + 1];
  return header?.includes("|") === true && delimiter !== undefined && TABLE_DELIMITER.test(delimiter);
}

function tableAfterHtml(token: Tokens.HTML, links: TokensList["links"]): Token[] | undefined {
  if (RAW_HTML_START.test(token.raw)) return undefined;
  const lines = token.raw.split("\n");
  let head = "";
  for (const [index, line] of lines.entries()) {
    head += `${line}\n`;
    if (!startsTable(lines, index + 1)) continue;
    const rest = parseChatMarkdownFragment(token.raw.slice(head.length), links);
    if (!tableWithRows(rest[0])) continue;
    return [{ ...token, raw: head, text: head }, ...withLooseTables(rest)];
  }
  return undefined;
}

function looseTable(token: Token, links: TokensList["links"]): Token[] | undefined {
  if (isIndentedCode(token)) return indentedTable(token, links);
  if (isHtmlBlock(token) && token.raw.includes("|")) return tableAfterHtml(token, links);
  return undefined;
}

function recoverTables(tokens: TokensList): Token[] {
  let changed = false;
  const result = tokens.flatMap((token) => {
    if (!isIndentedCode(token) && !isHtmlBlock(token)) return [token];
    let replacement = recoveredTokens.get(token);
    if (!replacement) {
      replacement = looseTable(token, tokens.links) ?? [token];
      recoveredTokens.set(token, replacement);
    }
    if (replacement[0] !== token) changed = true;
    return replacement;
  });
  return changed ? result : tokens;
}

export function withLooseTables(tokens: TokensList): Token[] {
  if (!tokens.some((token) => isIndentedCode(token) || isHtmlBlock(token))) return tokens;
  let result = recoveredLists.get(tokens);
  if (!result) {
    result = recoverTables(tokens);
    recoveredLists.set(tokens, result);
  }
  return result;
}
