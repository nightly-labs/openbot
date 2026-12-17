import type { Marked, Token, Tokens, TokensList } from "marked";

const TABLE_DELIMITER = /^[\s|:-]*-[\s|:-]*$/u;
const RAW_HTML_START = /^ {0,3}<(?:!--|\?|!\[CDATA\[|![a-z]|(?:pre|script|style|textarea)(?:[\s>]|$))/iu;

type ParseFragment = (body: string) => TokensList;

function isIndentedCode(token: Token): token is Tokens.Code {
  return token.type === "code" && token.codeBlockStyle === "indented";
}

function isHtmlBlock(token: Token): token is Tokens.HTML {
  return token.type === "html" && token.block === true;
}

function tableWithRows(token: Token | undefined): token is Tokens.Table {
  return token?.type === "table" && token.rows.length > 0;
}

function indentedTable(token: Tokens.Code, parse: ParseFragment): Token[] | undefined {
  if (!token.text.includes("|")) return undefined;
  const lines = token.text.split("\n").filter((line) => line.trim() !== "");
  if (!lines.every((line) => line.includes("|"))) return undefined;
  const blocks = parse(token.text).filter((block) => block.type !== "space");
  const [table] = blocks;
  if (blocks.length === 1 && tableWithRows(table)) return [{ ...table, raw: token.raw }];
}

function tableAfterHtml(token: Tokens.HTML, parse: ParseFragment): Token[] | undefined {
  if (!token.raw.includes("|") || RAW_HTML_START.test(token.raw)) return undefined;
  const lines = token.raw.split("\n");
  let head = "";
  for (const [index, line] of lines.entries()) {
    head += `${line}\n`;
    const header = lines[index + 1];
    const delimiter = lines[index + 2];
    if (!header?.includes("|") || !delimiter || !TABLE_DELIMITER.test(delimiter)) continue;
    const [table, ...rest] = parse(token.raw.slice(head.length));
    if (!tableWithRows(table)) continue;
    return [{ ...token, raw: head, text: head }, ...(proseAfterTable(table, parse) ?? [table]), ...rest];
  }
}

function proseAfterTable(token: Tokens.Table, parse: ParseFragment): Token[] | undefined {
  if (token.header.length < 2 || token.rows.length < 2) return undefined;
  const lines = token.raw.split("\n");
  const end = lines.findIndex((line, index) => index >= 2 && line.trim() !== "" && !line.includes("|"));
  if (end < 3) return undefined;
  const raw = `${lines.slice(0, end).join("\n")}\n`;
  return [{ ...token, raw, rows: token.rows.slice(0, end - 2) }, ...parse(token.raw.slice(raw.length))];
}

export function createReplyTableParser(markdown: Marked) {
  const recoveredTokens = new WeakMap<Token, Token[]>();
  const recoveredLists = new WeakMap<TokensList, Token[]>();
  return function withLooseTables(tokens: TokensList): Token[] {
    const cached = recoveredLists.get(tokens);
    if (cached) return cached;
    const parse = (source: string) => {
      const lexer = new markdown.Lexer(markdown.defaults);
      Object.assign(lexer.tokens.links, tokens.links);
      return lexer.lex(source);
    };
    const cacheToken = Object.keys(tokens.links).length === 0;
    const recover = (token: Token): Token[] | undefined => {
      if (!isIndentedCode(token) && !isHtmlBlock(token) && !tableWithRows(token)) return undefined;
      const cached = cacheToken ? recoveredTokens.get(token) : undefined;
      if (cached) return cached;
      const recovered = isIndentedCode(token)
        ? indentedTable(token, parse)
        : isHtmlBlock(token)
          ? tableAfterHtml(token, parse)
          : proseAfterTable(token, parse);
      if (cacheToken) recoveredTokens.set(token, recovered ?? [token]);
      return recovered;
    };
    let result: Token[] | undefined;
    for (const [index, token] of tokens.entries()) {
      const replacement = recover(token);
      if (replacement && replacement[0] !== token) {
        result ??= tokens.slice(0, index);
        result.push(...replacement);
      } else {
        result?.push(token);
      }
    }
    recoveredLists.set(tokens, result ?? tokens);
    return result ?? tokens;
  };
}
