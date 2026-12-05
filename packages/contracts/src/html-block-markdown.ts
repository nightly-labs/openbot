import { decodeHtmlEntities } from "./html-entities";

interface HtmlElement {
  tag: string;
  href?: string | undefined;
  children: HtmlNode[];
}

type HtmlNode = HtmlElement | string;

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const BLOCK_TAGS = new Set([...HEADING_TAGS, "p", "div", "ul", "ol", "li", "blockquote", "pre", "hr"]);
const INLINE_TAGS = new Set(["span", "br", "b", "strong", "i", "em", "s", "del", "code", "a"]);
const BLOCK_CONTAINERS = new Set(["", "div", "li", "blockquote"]);
const LIST_TAGS = new Set(["ul", "ol"]);
const VOID_TAGS = new Set(["br", "hr"]);
const SHARED_ATTRIBUTES = new Set(["style", "dir"]);
const TAG = /^<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z][a-z0-9-]*(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/iu;
const ATTRIBUTE = /([a-z][a-z0-9-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/giu;
const WEB_HREF = /^https?:\/\/[^\s<>"\\]+$/iu;
const HTML_SPACE = /[ \t\n\r\f]+/gu;
const MARKDOWN_PUNCTUATION = /[\\`*_[\]<>#|~$&]/gu;
const EDGE_PUNCTUATION = /^([.,:;!?'"“”‘’…–—-]*)([\s\S]*?)([.,:;!?'"“”‘’…–—-]*)$/u;
const MAX_DEPTH = 32;

function elementFrom(tag: string, attributes: string): HtmlElement | undefined {
  const element: HtmlElement = { tag, children: [] };
  for (const [, name = "", doubleQuoted, singleQuoted, bare] of attributes.matchAll(ATTRIBUTE)) {
    const key = name.toLowerCase();
    if (tag === "a" && key === "href") {
      const href = decodeHtmlEntities(doubleQuoted ?? singleQuoted ?? bare ?? "").trim();
      element.href = WEB_HREF.test(href) ? href : undefined;
    } else if (!SHARED_ATTRIBUTES.has(key)) return undefined;
  }
  return element;
}

function acceptsChild(parent: HtmlElement, tag: string): boolean {
  if (LIST_TAGS.has(parent.tag)) return tag === "li";
  if (tag === "li") return false;
  return INLINE_TAGS.has(tag) || BLOCK_CONTAINERS.has(parent.tag);
}

function parseHtml(source: string): HtmlElement | undefined {
  const root: HtmlElement = { tag: "", children: [] };
  const open: HtmlElement[] = [root];
  let rest = source;
  while (rest.length > 0) {
    const parent = open.at(-1) ?? root;
    const tagStart = rest.indexOf("<");
    if (tagStart !== 0) {
      const text = tagStart < 0 ? rest : rest.slice(0, tagStart);
      if (LIST_TAGS.has(parent.tag) && text.trim()) return undefined;
      parent.children.push(text);
      rest = rest.slice(text.length);
      continue;
    }
    const match = TAG.exec(rest);
    if (!match) return undefined;
    const [whole, closing, name = "", attributes = "", selfClosing] = match;
    const tag = name.toLowerCase();
    if (!BLOCK_TAGS.has(tag) && !INLINE_TAGS.has(tag)) return undefined;
    rest = rest.slice(whole.length);
    if (closing) {
      if (attributes.trim() || selfClosing || VOID_TAGS.has(tag) || parent.tag !== tag) return undefined;
      open.pop();
      continue;
    }
    const element = elementFrom(tag, attributes);
    if (!element || !acceptsChild(parent, tag)) return undefined;
    parent.children.push(element);
    if (!selfClosing && !VOID_TAGS.has(tag)) open.push(element);
    if (open.length > MAX_DEPTH) return undefined;
  }
  return open.length === 1 ? root : undefined;
}

function textContent(node: HtmlNode): string {
  if (typeof node === "string") return decodeHtmlEntities(node);
  if (node.tag === "br") return "\n";
  return node.children.map(textContent).join("");
}

function escapedText(text: string): string {
  return decodeHtmlEntities(text).replace(HTML_SPACE, " ").replace(MARKDOWN_PUNCTUATION, "\\$&");
}

function longestBacktickRun(text: string): number {
  return Math.max(0, ...Array.from(text.matchAll(/`+/gu), (run) => run[0].length));
}

function codeSpan(element: HtmlElement): string {
  const text = textContent(element).replace(HTML_SPACE, " ");
  if (!text.trim()) return text;
  const fence = "`".repeat(longestBacktickRun(text) + 1);
  const padding = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${padding}${text}${padding}${fence}`;
}

function wrapped(inner: string, mark: string): string {
  const start = inner.slice(0, inner.length - inner.trimStart().length);
  const end = inner.slice(inner.trimEnd().length);
  const [, before = "", core = "", after = ""] = EDGE_PUNCTUATION.exec(inner.trim()) ?? [];
  if (!core) return inner;
  return `${start}${before}${mark}${core}${mark}${after}${end}`;
}

function inlineMarkdown(nodes: readonly HtmlNode[], marks: ReadonlySet<string> = new Set()): string {
  return nodes.map((node) => (typeof node === "string" ? escapedText(node) : inlineElement(node, marks))).join("");
}

function marked(element: HtmlElement, mark: string, marks: ReadonlySet<string>): string {
  if (marks.has(mark)) return inlineMarkdown(element.children, marks);
  return wrapped(inlineMarkdown(element.children, new Set([...marks, mark])), mark);
}

function inlineElement(element: HtmlElement, marks: ReadonlySet<string>): string {
  const inner = () => inlineMarkdown(element.children, marks);
  switch (element.tag) {
    case "br":
      return "\n";
    case "b":
    case "strong":
      return marked(element, "**", marks);
    case "i":
    case "em":
      return marked(element, "*", marks);
    case "s":
    case "del":
      return marked(element, "~~", marks);
    case "code":
      return codeSpan(element);
    case "a": {
      const label = inner().replace(/\n/gu, " ").trim();
      if (!element.href) return label;
      return `[${label || escapedText(element.href)}](<${element.href}>)`;
    }
    default:
      return inner();
  }
}

function escapedLineStart(line: string): string {
  return line.replace(/^(\d+)([.)])/u, "$1\\$2").replace(/^([+=-])/u, "\\$1");
}

function paragraph(markdown: string): string {
  return markdown
    .split("\n")
    .map((line) => escapedLineStart(line.trim()))
    .join("\n")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

function codeBlock(element: HtmlElement): string {
  const text = textContent(element).replace(/^\n/u, "").replace(/\n+$/u, "");
  const fence = "`".repeat(Math.max(3, longestBacktickRun(text) + 1));
  return `${fence}\n${text}\n${fence}`;
}

function listItem(item: HtmlElement, marker: string): string {
  const [first = "", ...rest] = blockMarkdown(item.children).join("\n\n").split("\n");
  const indent = " ".repeat(marker.length + 1);
  return [`${marker} ${first}`.trimEnd(), ...rest.map((line) => (line ? `${indent}${line}` : ""))].join("\n");
}

function elementBlocks(element: HtmlElement): string[] {
  if (HEADING_TAGS.has(element.tag)) {
    const text = paragraph(inlineMarkdown(element.children)).replace(/\n/gu, " ");
    return text ? [`${"#".repeat(Number(element.tag.slice(1)))} ${text}`] : [];
  }
  switch (element.tag) {
    case "hr":
      return ["---"];
    case "pre":
      return [codeBlock(element)];
    case "blockquote": {
      const inner = blockMarkdown(element.children).join("\n\n");
      if (!inner) return [];
      return [
        inner
          .split("\n")
          .map((line) => (line ? `> ${line}` : ">"))
          .join("\n"),
      ];
    }
    case "ul":
    case "ol": {
      const items = element.children.filter((child): child is HtmlElement => typeof child !== "string");
      const markers = items.map((_, index) => (element.tag === "ol" ? `${index + 1}.` : "-"));
      return items.length > 0 ? [items.map((item, index) => listItem(item, markers[index] ?? "-")).join("\n")] : [];
    }
    default:
      return blockMarkdown(element.children);
  }
}

function blockMarkdown(nodes: readonly HtmlNode[]): string[] {
  const blocks: string[] = [];
  let run: HtmlNode[] = [];
  const flush = () => {
    const text = paragraph(inlineMarkdown(run));
    if (text) blocks.push(text);
    run = [];
  };
  for (const node of nodes) {
    if (typeof node === "string" || INLINE_TAGS.has(node.tag)) {
      run.push(node);
      continue;
    }
    flush();
    blocks.push(...elementBlocks(node));
  }
  flush();
  return blocks;
}

export function htmlBlockMarkdown(raw: string): string | undefined {
  const root = parseHtml(raw.trim());
  if (!root) return undefined;
  const markdown = blockMarkdown(root.children).join("\n\n");
  return markdown || undefined;
}
