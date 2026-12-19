import {
  blockChatMath,
  chatMathBlockInterrupts,
  chatMathBlockStart,
  chatMathStart,
  inlineChatMath,
} from "@openbot/contracts/chat-math";
import { chatTagReferenceAt } from "@openbot/contracts/chat-tag-references";
import { replyTables } from "@openbot/contracts/markdown-tables";
import { replaceEqualDeep } from "@tanstack/react-query";
import { Marked, type MarkedExtension, type Token, type TokensList } from "marked";
import markedCjkFriendly from "marked-cjk-friendly";
import { nextPhoneNumberIndex, phoneNumberAtStart } from "./chat-phone-number";

const options: MarkedExtension = {
  gfm: true,
  breaks: true,
  tokenizer: {
    lheading(source) {
      const heading = this.rules.block.lheading.exec(source);
      return heading && chatMathBlockInterrupts(source, heading[0].length) ? undefined : false;
    },
  },
  extensions: [
    {
      name: "blockMath",
      level: "block",
      start: chatMathBlockStart,
      tokenizer(source) {
        const math = blockChatMath(source);
        if (math) return { type: "blockMath", raw: math.raw, text: math.tex, display: true };
      },
    },
    {
      name: "inlineMath",
      level: "inline",
      start: chatMathStart,
      tokenizer(source) {
        const math = inlineChatMath(source);
        if (math) return { type: "inlineMath", raw: math.raw, text: math.tex, display: math.display };
      },
    },
    {
      name: "chatTag",
      level: "inline",
      start: (source) => source.indexOf("@["),
      tokenizer(source) {
        const reference = chatTagReferenceAt(source);
        if (!reference) return;
        const raw = source.slice(0, reference.end);
        switch (reference.kind) {
          case "agent":
            return { type: "agentMention", raw };
          case "skill":
          case "mcp":
            return { type: "skillMention", raw };
          case "tab":
            return { type: "tabMention", raw };
          case "quote":
            return { type: "text", raw, text: `“${reference.name}”` };
          case "thread":
            return { type: "text", raw, text: reference.name };
        }
      },
    },
    {
      name: "phoneNumber",
      level: "inline",
      start: nextPhoneNumberIndex,
      tokenizer(source, tokens) {
        if (this.lexer.state.inLink) return;
        const phone = phoneNumberAtStart(source, tokens.at(-1)?.raw.at(-1) ?? "");
        if (!phone) return;
        return {
          type: "link",
          raw: phone.text,
          href: phone.href,
          title: null,
          text: phone.text,
          tokens: [{ type: "text", raw: phone.text, text: phone.text, escaped: false }],
        };
      },
    },
  ],
};
const markdown = new Marked(options, markedCjkFriendly());
const replyMarkdown = new Marked(options, markedCjkFriendly(), replyTables);

export function parseChatMarkdownDocument(body: string): TokensList {
  return markdown.lexer(body);
}

const MAX_STREAMING_BODIES = 8;
const REPARSED_BLOCKS = 2;
const ENDED_BY_BLANK_LINE = new Set(["paragraph", "heading", "hr", "table", "blockquote", "html", "code", "blockMath"]);
const LINK_DEFINITION = /^ {0,3}\[[^\]\n]+\]:/m;
const INLINE_STATE_TAG = /<\/?(?:a|pre|code|kbd|script)[\s>]/i;
interface StreamingBody {
  body: string;
  tokens: TokensList;
  parser: Marked;
}
const streamingBodies: StreamingBody[] = [];

function rawLength(tokens: readonly Token[]): number {
  return tokens.reduce((length, token) => length + token.raw.length, 0);
}

function settledLength(tokens: readonly Token[]): number {
  let blocks = 0;
  for (let index = tokens.length - 1; index > 0; index -= 1) {
    if (tokens[index]?.type !== "space") {
      blocks += 1;
      continue;
    }
    const before = tokens[index - 1];
    if (
      blocks >= REPARSED_BLOCKS &&
      before &&
      ENDED_BY_BLANK_LINE.has(before.type) &&
      !(before.type === "code" && before.codeBlockStyle === "indented")
    )
      return index + 1;
  }
  return 0;
}

export function parseStreamingChatMarkdown(body: string, looseTables = false): TokensList {
  const parser = looseTables ? replyMarkdown : markdown;
  let index = -1;
  for (const [candidate, entry] of streamingBodies.entries()) {
    if (
      entry.parser === parser &&
      body.startsWith(entry.body) &&
      (index < 0 || entry.body.length > (streamingBodies[index]?.body.length ?? 0))
    )
      index = candidate;
  }
  const previous = index >= 0 ? streamingBodies.splice(index, 1)[0] : undefined;
  const tokens = previous ? shareUnchanged(previous.tokens, continueParse(body, previous)) : parser.lexer(body);
  if (streamingBodies.length >= MAX_STREAMING_BODIES) streamingBodies.shift();
  streamingBodies.push({ body, tokens, parser });
  return tokens;
}

function shareUnchanged(previous: TokensList, tokens: TokensList): TokensList {
  if (tokens === previous) return tokens;
  return Object.assign(
    tokens.map((token, index) => replaceEqualDeep(previous[index], token)),
    { links: tokens.links },
  );
}

function continueParse(body: string, previous: StreamingBody): TokensList {
  if (body === previous.body) return previous.tokens;
  if (
    body.includes("\r") ||
    LINK_DEFINITION.test(body) ||
    chatMathBlockStart(body) !== undefined ||
    rawLength(previous.tokens) !== previous.body.length
  )
    return previous.parser.lexer(body);
  const stable = previous.tokens.slice(0, settledLength(previous.tokens));
  if (stable.some((token) => INLINE_STATE_TAG.test(token.raw))) return previous.parser.lexer(body);
  const rest = previous.parser.lexer(body.slice(rawLength(stable)));
  return Object.assign([...stable, ...rest], { links: rest.links });
}

const MAX_CACHED_BODIES = 600;
const parsedBodies = new Map<string, TokensList>();

function cacheKey(body: string, looseTables: boolean) {
  return (looseTables ? "reply:" : "text:") + body;
}

export function preloadChatMarkdown(body: string): boolean {
  if (parsedBodies.has(cacheKey(body, true))) return false;
  parseFinishedChatMarkdown(body, true);
  return true;
}

export function parseFinishedChatMarkdown(body: string, looseTables = false) {
  const key = cacheKey(body, looseTables);
  const cached = parsedBodies.get(key);
  if (cached) {
    parsedBodies.delete(key);
    parsedBodies.set(key, cached);
    return cached;
  }
  const tokens = (looseTables ? replyMarkdown : markdown).lexer(body);
  const oldest = parsedBodies.keys().next().value;
  if (parsedBodies.size >= MAX_CACHED_BODIES && oldest !== undefined) parsedBodies.delete(oldest);
  parsedBodies.set(key, tokens);
  return tokens;
}

export function parseInlineChatMarkdown(body: string): Token[] {
  const tokens = new markdown.Lexer(markdown.defaults).inlineTokens(body);
  return [{ type: "paragraph", raw: body, text: body, tokens }];
}

export function walkChatMarkdown(tokens: Token[], visit: (token: Token) => void): void {
  void markdown.walkTokens(tokens, visit);
}
