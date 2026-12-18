import { EMAIL_LIMITS } from "@openbot/contracts/ipc";

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
  bull: "•",
  middot: "·",
  zwnj: "",
  zwj: "",
};

function codePointText(value: number): string {
  return Number.isInteger(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "";
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/giu, (entity, body: string) => {
    if (body.startsWith("#x") || body.startsWith("#X")) return codePointText(Number.parseInt(body.slice(2), 16));
    if (body.startsWith("#")) return codePointText(Number.parseInt(body.slice(1), 10));
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}

const BLOCK_TAGS =
  /<\s*\/?\s*(?:p|div|br|tr|li|ul|ol|table|h[1-6]|blockquote|section|article|header|footer|hr|pre)\b[^>]*>/giu;

export function htmlToText(html: string): string {
  const stripped = html
    .replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/<\s*(script|style|head|title|template)\b[\s\S]*?<\s*\/\s*\1\s*>/giu, "")
    .replace(/<\s*(?:script|style|head)\b[\s\S]*$/iu, "")
    .replace(BLOCK_TAGS, "\n")
    .replace(/<[^>]*>/gu, "");
  return collapseBlankLines(
    decodeEntities(stripped)
      .split("\n")
      .map((line) => line.replace(/[ \t\f\v ]+/gu, " ").trim())
      .join("\n"),
  );
}

export function mailHtml(html: string | undefined): string | null {
  if (!html) return null;
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/<\s*(script|noscript|template|title)\b[\s\S]*?<\s*\/\s*\1\s*>/giu, "")
    .trim();
  if (!cleaned || cleaned.length > EMAIL_LIMITS.html) return null;
  return cleaned;
}

export function collapseBlankLines(text: string): string {
  return text
    .replace(/\r\n?/gu, "\n")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

const LEADING_MIME_HEADERS = /^(?:(?:content-[a-z-]+|mime-version)[ \t]*:[^\n]*\n(?:[ \t]+[^\n]*\n)*)+[ \t]*\n/iu;
const TEXT_PART_TYPE = /^content-type[ \t]*:[ \t]*text\/(?:plain|html)\b/imu;
const WEB_ADDRESS = /\b(?:https?:\/\/|www\.)\S+/giu;
const ADDRESS_END_PUNCTUATION = /[.,;:!?)\]]+$/u;
const STUB_TEXT_CHARS = 500;
const RICHER_HTML_FACTOR = 3;

function comparableText(text: string): string {
  return text.replace(WEB_ADDRESS, " ").replace(/\s+/gu, " ").trim().toLowerCase();
}

function htmlSaysMore(plain: string, htmlText: string): boolean {
  const shortPlain = comparableText(plain);
  const longHtml = comparableText(htmlText);
  if (longHtml.length < Math.max(1, shortPlain.length) * RICHER_HTML_FACTOR) return false;
  return shortPlain.length <= STUB_TEXT_CHARS || longHtml.includes(shortPlain);
}

function withoutLeadingMimeHeaders(text: string): string {
  const block = LEADING_MIME_HEADERS.exec(text)?.[0];
  return block && TEXT_PART_TYPE.test(block) ? text.slice(block.length) : text;
}

function withPlainLinks(htmlText: string, plain: string): string {
  const addresses = (plain.match(WEB_ADDRESS) ?? []).map((address) => address.replace(ADDRESS_END_PUNCTUATION, ""));
  const missing = [...new Set(addresses)].filter((address) => !htmlText.includes(address));
  return missing.length === 0 ? htmlText : `${htmlText}\n\n${missing.join("\n")}`;
}

export function readableBody(plain: string, html: string | null | undefined): string {
  const text = collapseBlankLines(withoutLeadingMimeHeaders(collapseBlankLines(plain)));
  if (!html) return text;
  if (!text) return htmlToText(html);
  if (html.length > EMAIL_LIMITS.html || html.length < text.length * RICHER_HTML_FACTOR) return text;
  const htmlText = htmlToText(html);
  return htmlSaysMore(text, htmlText) ? withPlainLinks(htmlText, text) : text;
}

export function clip(text: string, max: number): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false };
  return { text: text.slice(0, max), truncated: true };
}

const QUOTE_HEADER_PATTERN =
  /^(?:on\b.*\bwrote:|am\b.*\bschrieb\b.*:|le\b.*\ba écrit\s*:|-{2,}\s*original message\s*-{2,})$/iu;

export function previewText(text: string): string {
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    if (line.startsWith(">")) continue;
    if (QUOTE_HEADER_PATTERN.test(line)) break;
    if (line) lines.push(line);
    if (lines.join(" ").length > EMAIL_LIMITS.preview) break;
  }
  return lines.join(" ").replace(/\s+/gu, " ").trim().slice(0, EMAIL_LIMITS.preview);
}

const REPLY_PREFIX = /^\s*(?:re|fwd?|fw|aw|sv|wg)\s*(?:\[\d+\])?\s*:\s*/iu;

export function normalizeSubject(subject: string): string {
  let current = subject;
  for (let step = 0; step < 10 && REPLY_PREFIX.test(current); step += 1) current = current.replace(REPLY_PREFIX, "");
  return current.trim();
}

export function hasReplyPrefix(subject: string): boolean {
  return REPLY_PREFIX.test(subject);
}

function decodeCharset(buffer: Uint8Array, charset: string | undefined): string {
  try {
    return new TextDecoder(charset?.trim() || "utf-8").decode(buffer);
  } catch {
    return new TextDecoder("utf-8").decode(buffer);
  }
}

function decodeQuotedPrintable(text: string): Uint8Array {
  const joined = text.replace(/=\r?\n/gu, "");
  const bytes: number[] = [];
  for (let index = 0; index < joined.length; index += 1) {
    const char = joined[index];
    const hex = joined.slice(index + 1, index + 3);
    if (char === "=" && /^[0-9a-f]{2}$/iu.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(...Buffer.from(char ?? "", "latin1"));
    }
  }
  return Uint8Array.from(bytes);
}

function decodeBase64(text: string): Uint8Array {
  const compact = text.replace(/[^A-Za-z0-9+/=]/gu, "");
  return Buffer.from(compact.slice(0, compact.length - (compact.length % 4)), "base64");
}

export function decodePart(
  content: Buffer,
  options: { encoding: string | undefined; charset: string | undefined; decoded: boolean },
): string {
  const encoding = options.decoded ? "" : (options.encoding ?? "").toLowerCase();
  const bytes =
    encoding === "base64"
      ? decodeBase64(content.toString("latin1"))
      : encoding === "quoted-printable"
        ? decodeQuotedPrintable(content.toString("latin1"))
        : content;
  return decodeCharset(bytes, options.charset);
}

export function messageIds(value: string | undefined | null): string[] {
  if (!value) return [];
  return [...value.matchAll(/<[^<>\s]{1,998}>/gu)].map((match) => match[0]);
}

export function parseHeaderBlock(headers: Buffer | undefined): Map<string, string> {
  const values = new Map<string, string>();
  if (!headers) return values;
  const unfolded = headers.toString("utf8").replace(/\r?\n[ \t]+/gu, " ");
  for (const line of unfolded.split(/\r?\n/u)) {
    const separator = line.indexOf(":");
    if (separator <= 0) continue;
    const name = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    values.set(name, values.has(name) ? `${values.get(name)} ${value}` : value);
  }
  return values;
}
