import { chatPreviewKind } from "@openbot/contracts/chat-preview";
import { markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import { cleanAgentMessageText } from "./agent-message-text";

const HTML_READ_LIMIT = 20_000;
const DOCUMENT_START = /^\s*<(?:!doctype\s+html|html|head|body)(?=[\s/>])/iu;
const CLOSED_BLOCK_START = /^\s*<(style|script|title)\b[^>]*>[\s\S]*?<\/\1\s*>/iu;
const LAST_WORD = /[\s<>][^\s<>]*$/u;
const FENCE_OPENING = /^\s{0,3}(`{3,}(?!.*`)|~{3,})\s*(\S*)/u;
const TITLE = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/iu;
const COMMENT = /<!--[\s\S]*?(?:-->|(?![\s\S]))/gu;
const NOT_TITLE_BLOCK = /<(svg|style|script|template|noscript)\b[\s\S]*?(?:<\/\1\s*>|(?![\s\S]))/giu;
const HIDDEN_BLOCK = /<(head|style|script|template|noscript)\b[\s\S]*?(?:<\/\1\s*>|(?![\s\S]))/giu;
const HEADING = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]\s*>/giu;
const TAG = /<\/?[a-z!][^>]*>?/giu;
const ENTITY = /&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]+));/giu;
const NAMED_ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
  ["ndash", "–"],
  ["mdash", "—"],
  ["lsquo", "‘"],
  ["rsquo", "’"],
  ["ldquo", "“"],
  ["rdquo", "”"],
  ["laquo", "«"],
  ["raquo", "»"],
  ["hellip", "…"],
  ["middot", "·"],
  ["bull", "•"],
  ["copy", "©"],
  ["reg", "®"],
  ["trade", "™"],
  ["euro", "€"],
]);

export function htmlReplyText(reply: string): string | null {
  const source = htmlSource(wholeWords(cleanAgentMessageText(reply)));
  if (source === null) return null;
  const withoutComments = source.replace(COMMENT, " ");
  const title = readable(TITLE.exec(withoutComments.replace(NOT_TITLE_BLOCK, " "))?.[1] ?? "");
  if (title) return title;
  const body = withoutComments.replace(HIDDEN_BLOCK, " ");
  const headings = Array.from(body.matchAll(HEADING), (match) => readable(match[1] ?? "")).filter(Boolean);
  return headings.length ? headings.join(". ") : readable(body);
}

function wholeWords(reply: string): string {
  if (reply.length <= HTML_READ_LIMIT) return reply;
  const start = reply.slice(0, HTML_READ_LIMIT);
  return start.slice(0, Math.max(start.search(LAST_WORD), 0));
}

function htmlSource(reply: string): string | null {
  return DOCUMENT_START.test(reply) || CLOSED_BLOCK_START.test(reply) ? reply : onlyHtmlFence(reply);
}

function onlyHtmlFence(reply: string): string | null {
  const outside: string[] = [];
  let fence: { marker: string; html: boolean; lines: string[] } | null = null;
  let html: string | null = null;
  for (const line of reply.split(/\r\n?|\n/u)) {
    if (!fence) {
      const opening = FENCE_OPENING.exec(line);
      if (opening) fence = { marker: opening[1] ?? "", html: chatPreviewKind(opening[2]) === "html", lines: [] };
      else outside.push(line);
      continue;
    }
    if (!closesFence(line, fence.marker)) {
      fence.lines.push(line);
      continue;
    }
    if (fence.html) html ??= fence.lines.join("\n");
    fence = null;
  }
  if (fence?.html) html ??= fence.lines.join("\n");
  if (html === null || markdownPreviewText(outside.join("\n"))) return null;
  return html;
}

function closesFence(line: string, marker: string): boolean {
  const trimmed = line.trim();
  return trimmed.length >= marker.length && trimmed === (marker[0] ?? "").repeat(trimmed.length);
}

function readable(html: string): string {
  return decodeEntities(html.replace(TAG, " ")).replace(/\s+/gu, " ").trim();
}

function decodeEntities(text: string): string {
  return text.replace(ENTITY, (entity, decimal?: string, hex?: string, name?: string) => {
    if (name) return NAMED_ENTITIES.get(name.toLowerCase()) ?? entity;
    const code = decimal ? Number(decimal) : Number.parseInt(hex ?? "", 16);
    const character = code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
    return character ? String.fromCodePoint(code) : entity;
  });
}
