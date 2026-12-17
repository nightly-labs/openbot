import { type MarkedExtension, Tokenizer } from "marked";

const COLUMN_SEPARATOR = /(?:^|[^\\])(?:\\\\)*\|/u;
const RAW_HTML_START = /^ {0,3}<(?:!--|\?|!\[CDATA\[|![a-z]|(?:pre|script|style|textarea)(?:[\s>]|$))/iu;

export const replyTables: MarkedExtension = {
  tokenizer: {
    table(source) {
      const table = Tokenizer.prototype.table.call(this, source);
      if (!table || !this.lexer.state.top || this.lexer.state.inBlockquote) return table;
      if (table.header.length < 2 || table.rows.length < 2) return table;
      const lines = table.raw.split("\n");
      const end = lines.findIndex((line, index) => index >= 2 && !COLUMN_SEPARATOR.test(line));
      if (end < 3) return table;
      table.raw = lines.slice(0, end).join("\n");
      table.rows.length = end - 2;
      return table;
    },
    html(source) {
      const html = Tokenizer.prototype.html.call(this, source);
      if (!html || !this.lexer.state.top || this.lexer.state.inBlockquote || RAW_HTML_START.test(html.raw)) return html;
      for (const newline of html.raw.matchAll(/\n/gu)) {
        const rest = html.raw.slice(newline.index + 1);
        const header = this.rules.other.tableHeader.exec(rest);
        if (
          !this.rules.other.fencesBeginRegex(3).test(rest) &&
          !(header?.[1] && COLUMN_SEPARATOR.test(header[1]) && this.rules.block.table.exec(rest)?.[3]?.trim())
        )
          continue;
        const raw = html.raw.slice(0, newline.index);
        return { ...html, raw, text: raw };
      }
      return html;
    },
  },
  extensions: [
    {
      name: "indentedReplyTable",
      level: "block",
      tokenizer(source, tokens) {
        if (tokens !== this.lexer.tokens || !/^(?: {4}| {0,3}\t)/u.test(source)) return;
        const tokenizer = this.lexer.options.tokenizer;
        const code = tokenizer?.code(source);
        if (
          !code?.text.includes("|") ||
          !code.text
            .trimEnd()
            .split("\n")
            .every((line) => COLUMN_SEPARATOR.test(line))
        )
          return;
        const table = tokenizer?.table(code.text);
        if (table && table.rows.length > 0 && table.raw.trimEnd() === code.text.trimEnd()) {
          return { ...table, raw: code.raw };
        }
      },
    },
  ],
};
