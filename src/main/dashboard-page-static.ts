import { createHash } from "node:crypto";
import { isChatChartLanguage } from "@openbot/contracts/chat-chart";
import { CHART_THEME_COLORS, type ChatVisualAppearance } from "@openbot/contracts/chat-visual";
import { type DashboardPage, dashboardPageActionId, parseDashboardStats } from "@openbot/contracts/ipc";
import { type AppTranslate, localeDirection, type TranslatedLocale } from "@openbot/i18n";
import { redactSecrets } from "@openbot/logging";
import { Marked, type Token, type Tokens } from "marked";
import { STATIC_CHART_STYLE, staticChartHtml } from "./dashboard-page-chart";

const SAFE_LINK_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);
const SAFE_IMAGE_PROTOCOLS = new Set(["https:"]);

const STATIC_PAGE_POLICY = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src https: data:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

function chartColors(scheme: ChatVisualAppearance): string {
  return Object.entries(CHART_THEME_COLORS[scheme])
    .map(([key, color]) => `${key}: ${color};`)
    .join(" ");
}

const PAGE_THEME_STYLE = `
:root { color-scheme: light dark; --background: #f5f5f6; --foreground: #141414; --muted-foreground: #6b6b70; --muted: #ffffff; --card: #ffffff; --card-foreground: #141414; --border: rgba(20, 20, 20, 0.1); --accent: #0064c8; --destructive: #c0141d; --success: #187a41; ${chartColors("light")} --radius: 12px; --font-sans: -apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", "Noto Sans Arabic", sans-serif; --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Monaco, Consolas, monospace; }
@media (prefers-color-scheme: dark) { :root { --background: #1a1a1a; --foreground: #ffffff; --muted-foreground: #979797; --muted: #212121; --card: #212121; --card-foreground: #ffffff; --border: rgba(255, 255, 255, 0.08); --accent: #42a0ff; --destructive: #ff6069; --success: #31cf76; ${chartColors("dark")} } }
body { margin: 0; background: var(--background); color: var(--foreground); font-family: var(--font-sans); }
`;

const STATIC_PAGE_STYLE = `
:root { --page: var(--background); --ink: var(--foreground); --line: var(--border); --good: var(--chart-positive); --bad: var(--chart-negative); }
* { box-sizing: border-box; }
body { font-size: 15px; line-height: 1.55; -webkit-font-smoothing: antialiased; overflow-wrap: break-word; }
main { max-width: 1120px; margin: 0 auto; padding: 40px 32px 64px; }
h1 { font-size: 30px; line-height: 1.15; letter-spacing: -0.02em; margin: 0 0 8px; }
h2 { font-size: 15px; font-weight: 600; margin: 0 0 14px; }
h3 { font-size: 15px; margin: 16px 0 8px; }
a { color: var(--accent); }
.page-head { margin-bottom: 20px; }
.intro p { color: var(--muted-foreground); margin: 0 0 6px; max-width: 72ch; }
.meta { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 10px 0 0; color: var(--muted-foreground); font-size: 13px; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 16px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 20px 22px; min-width: 0; overflow-x: auto; }
.card.wide { grid-column: 1 / -1; }
.card > :first-child, .card > h2 + * { margin-top: 0; }
.card > :last-child { margin-bottom: 0; }
.card .figure figcaption { color: var(--ink); font-size: 14px; letter-spacing: -0.015em; font-weight: 600; margin-bottom: 12px; }
table { border-collapse: collapse; width: max-content; min-width: 100%; font-size: 14px; font-variant-numeric: tabular-nums; }
th, td { max-width: 32ch; text-align: start; padding: 9px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { color: var(--muted-foreground); font-size: 13px; font-weight: 500; }
tbody tr:last-child td { border-bottom: 0; }
ul, ol { padding-inline-start: 20px; }
li + li { margin-top: 8px; }
li::marker { color: var(--muted-foreground); }
li:has(> input[type="checkbox"]), li:has(> p:first-child > input[type="checkbox"]:first-child), li:has(> .item:first-child > .item-text > input[type="checkbox"]:first-child) { list-style: none; margin-inline-start: -20px; }
li:has(> input[type="checkbox"] + .item) { display: flex; align-items: baseline; }
li > input[type="checkbox"] + .item { flex: 1 1 auto; min-width: 0; margin-inline-start: 0.25em; }
input[type="checkbox"] { margin: 0; margin-inline-end: 8px; vertical-align: -1px; accent-color: var(--ink); }
del { color: var(--muted-foreground); }
h3:first-child { margin-top: 0; }
blockquote { margin: 12px 0; padding-block: 2px; padding-inline: 14px 0; border-inline-start: 3px solid var(--line); color: var(--muted-foreground); }
blockquote > :first-child { margin-top: 0; }
blockquote > :last-child { margin-bottom: 0; }
hr { border: 0; border-top: 1px solid var(--line); margin: 16px 0; }
.item { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin: 12px 0; }
li > .item { margin: 0; }
.item-text { flex: 1 1 14em; min-width: 0; }
.item-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; margin-inline-start: auto; }
.item-actions .action { margin: 0; }
pre { overflow-x: auto; background: var(--page); border-radius: 10px; padding: 12px; }
code { font-family: var(--font-mono); font-size: 13px; }
img { max-width: 100%; border-radius: 10px; }
.stats { display: flex; flex-wrap: wrap; overflow: hidden; margin: 0 0 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); }
.card .stats { background: transparent; }
.stat { display: flex; flex: 1 1 170px; flex-direction: column; gap: 2px; min-width: 0; padding: 16px 20px; box-shadow: -1px 0 0 var(--line), 0 -1px 0 var(--line); }
.stat-label, .stat-note { color: var(--muted-foreground); font-size: 13px; }
.stat-value { font-size: 30px; font-weight: 600; line-height: 1.15; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.stat-note.good { color: var(--good); }
.stat-note.bad { color: var(--bad); }
.action { display: inline-flex; align-items: center; min-height: 26px; max-width: 100%; margin-inline: 2px 4px; border: 1px solid var(--line); border-radius: 13px; padding: 4px 12px; color: var(--ink); font-size: 13px; font-weight: 500; line-height: 1.25; vertical-align: baseline; cursor: default; }
.action.primary { background: var(--ink); color: var(--page); border-color: var(--ink); }
@media (max-width: 600px) { main { padding: 24px 16px 40px; } h1 { font-size: 24px; } .stat-value { font-size: 24px; } .card { padding: 16px; } }
`;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function allowedUrl(href: string, protocols: ReadonlySet<string>): string | null {
  const url = URL.parse(href);
  return url !== null && protocols.has(url.protocol) ? url.href : null;
}

function statsHtml(source: string): string {
  const tiles = parseDashboardStats(source).map((tile) => {
    const tone = tile.tone === undefined ? "" : ` ${tile.tone}`;
    const note = tile.note === undefined ? "" : `<span class="stat-note${tone}">${escapeHtml(tile.note)}</span>`;
    return `<div class="stat"><span class="stat-label">${escapeHtml(tile.label)}</span><strong class="stat-value">${escapeHtml(tile.value)}</strong>${note}</div>`;
  });
  return `<div class="stats">${tiles.join("")}</div>`;
}

function isActionLink(token: Token): boolean {
  return token.type === "link" && dashboardPageActionId(token.href) !== null && token.text.trim().length > 0;
}

function isSkippedBlock(token: Token | undefined): boolean {
  return token?.type === "space" || token?.type === "def";
}

function isBlankText(token: Token): boolean {
  return token.type === "text" && token.raw.trim().length === 0;
}

interface TrailingActions {
  text: Token[];
  actions: Token[];
}

function trailingActions(tokens: readonly Token[]): TrailingActions | null {
  let start = tokens.length;
  while (start > 0) {
    const token = tokens[start - 1];
    if (token === undefined || !(isActionLink(token) || isBlankText(token))) break;
    start -= 1;
  }
  const actions = tokens.slice(start).filter(isActionLink);
  if (actions.length === 0) return null;
  return { text: tokens.slice(0, start), actions };
}

function hasText(tokens: readonly Token[]): boolean {
  return tokens.some((token) => !isBlankText(token));
}

function itemHtml(split: TrailingActions, parseInline: (tokens: Token[]) => string): string {
  const actions = `<div class="item-actions">${parseInline(split.actions)}</div>`;
  if (!hasText(split.text)) return `<div class="item">${actions}</div>`;
  return `<div class="item"><div class="item-text">${parseInline(split.text)}</div>${actions}</div>`;
}

function mergeActionRows(tokens: Token[]): void {
  for (let index = tokens.length - 1; index > 0; index -= 1) {
    const token = tokens[index];
    let previousIndex = index - 1;
    while (previousIndex > 0 && isSkippedBlock(tokens[previousIndex])) previousIndex -= 1;
    const previous = tokens[previousIndex];
    if (token?.type !== "paragraph" || previous?.type !== "paragraph") continue;
    if (token.tokens === undefined || previous.tokens === undefined) continue;
    const split = trailingActions(token.tokens);
    if (split === null || hasText(split.text)) continue;
    previous.tokens.push({ type: "text", raw: " ", text: " " }, ...split.actions);
    tokens.splice(index, 1);
  }
}

function createRenderer(translate: AppTranslate): Marked {
  const marked = new Marked({ gfm: true, breaks: false, async: false });
  marked.use({
    hooks: {
      processAllTokens(tokens) {
        mergeActionRows(tokens);
        return tokens;
      },
    },
    renderer: {
      paragraph({ tokens }: Tokens.Paragraph) {
        const split = trailingActions(tokens);
        if (split === null || !hasText(split.text)) return false;
        return itemHtml(split, (part) => this.parser.parseInline(part));
      },
      text(token: Tokens.Text | Tokens.Escape) {
        if (!("tokens" in token) || token.tokens === undefined) return false;
        const split = trailingActions(token.tokens);
        if (split === null || !hasText(split.text)) return false;
        return itemHtml(split, (part) => this.parser.parseInline(part));
      },
      html({ text }: Tokens.HTML | Tokens.Tag) {
        return escapeHtml(text);
      },
      code({ text, lang }: Tokens.Code) {
        const language = (lang ?? "").trim().toLowerCase();
        if (language === "stats") return statsHtml(text);
        const chart = isChatChartLanguage(language)
          ? staticChartHtml(text, language, translate("chart.forecast.label"))
          : null;
        if (chart !== null) return chart;
        return `<pre><code>${escapeHtml(text)}</code></pre>`;
      },
      link({ href, title, tokens }: Tokens.Link) {
        const label = this.parser.parseInline(tokens);
        if (dashboardPageActionId(href) !== null) {
          if (label.trim().length === 0) return "";
          const primary = title === "primary" ? " primary" : "";
          return `<span class="action${primary}">${label}</span>`;
        }
        const safe = allowedUrl(href, SAFE_LINK_PROTOCOLS);
        if (safe === null) return label;
        return `<a href="${escapeHtml(safe)}" rel="noopener noreferrer nofollow" target="_blank">${label}</a>`;
      },
      image({ href, text }: Tokens.Image) {
        const safe = allowedUrl(href, SAFE_IMAGE_PROTOCOLS) ?? (href.startsWith("data:image/") ? href : null);
        if (safe === null) return escapeHtml(text);
        return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(text)}" loading="lazy" referrerpolicy="no-referrer">`;
      },
    },
  });
  return marked;
}

interface MarkdownSection {
  heading: string | null;
  body: string;
}

function sameText(left: string, right: string): boolean {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

function markdownSections(title: string, markdown: string): MarkdownSection[] {
  const sections: MarkdownSection[] = [{ heading: null, body: "" }];
  let fence: string | null = null;
  for (const line of markdown.split("\n")) {
    const fenceMatch = /^\s*(`{3,}|~{3,})/u.exec(line);
    if (fenceMatch?.[1] !== undefined) {
      if (fence === null) fence = fenceMatch[1];
      else if (fenceMatch[1].startsWith(fence)) fence = null;
    }
    const heading = fence === null ? /^ {0,3}#{1,2}\s+(.+?)(?:\s+#+)?\s*$/u.exec(line) : null;
    if (heading?.[1] !== undefined) {
      const repeatsTitle = sections.length === 1 && sections[0]?.body.trim() === "" && sameText(heading[1], title);
      if (!repeatsTitle) sections.push({ heading: heading[1].trim(), body: "" });
      continue;
    }
    const current = sections[sections.length - 1];
    if (current) current.body += `${line}\n`;
  }
  return sections.filter((section) => section.heading !== null || section.body.trim().length > 0);
}

function hasWideFence(body: string): boolean {
  return Array.from(body.matchAll(/^\s*(?:`{3,}|~{3,})\s*(\S*)/gmu)).some(
    ([, language = ""]) => language.toLowerCase() === "stats" || isChatChartLanguage(language),
  );
}

function isWideSection(body: string): boolean {
  return /^\s*\|.*\|\s*$/mu.test(body) || hasWideFence(body) || body.length > 1_200;
}

function filledRows(wide: readonly boolean[]): boolean[] {
  const filled = [...wide];
  let rowStart: number | null = null;
  filled.forEach((isWide, index) => {
    if (isWide) {
      if (rowStart !== null) filled[rowStart] = true;
      rowStart = null;
      return;
    }
    rowStart = rowStart === null ? index : null;
  });
  if (rowStart !== null) filled[rowStart] = true;
  return filled;
}

interface IntroParts {
  text: string;
  stats: string;
}

function introParts(body: string): IntroParts {
  const text: string[] = [];
  const stats: string[] = [];
  let fence: { mark: string; stats: boolean } | null = null;
  for (const line of body.split("\n")) {
    const mark = /^\s*(`{3,}|~{3,})\s*(\S*)/u.exec(line);
    if (fence === null) {
      if (mark?.[1] !== undefined) fence = { mark: mark[1], stats: mark[2]?.toLowerCase() === "stats" };
      (fence?.stats ? stats : text).push(line);
      continue;
    }
    (fence.stats ? stats : text).push(line);
    if (mark?.[1]?.startsWith(fence.mark)) fence = null;
  }
  return { text: text.join("\n"), stats: stats.join("\n") };
}

export interface DashboardPageLanguage {
  locale: TranslatedLocale;
  translate: AppTranslate;
}

function updatedText(updatedAt: string, language: DashboardPageLanguage): string | null {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) return null;
  const time = new Intl.DateTimeFormat(language.locale, { dateStyle: "medium" }).format(date);
  return language.translate("dashboard.updated", { time });
}

function sourcesText(sources: readonly string[], language: DashboardPageLanguage): string | null {
  const names = sources.map((source) => redactSecrets(source).trim()).filter((source) => source.length > 0);
  if (names.length === 0) return null;
  const list = new Intl.ListFormat(language.locale, { style: "long", type: "conjunction" }).format(names);
  return language.translate("dashboard.publicPage.sources", { sources: list });
}

function metaHtml(page: DashboardPage, language: DashboardPageLanguage): string {
  const items = [updatedText(page.updatedAt, language), sourcesText(page.sources ?? [], language)].filter(
    (item) => item !== null,
  );
  if (items.length === 0) return "";
  return `<p class="meta">${items.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</p>`;
}

function markdownBody(title: string, markdown: string, meta: string, translate: AppTranslate): string {
  const marked = createRenderer(translate);
  const render = (source: string) => marked.parse(source, { async: false });
  const sections = markdownSections(title, markdown);
  const intro = sections[0]?.heading === null ? sections.shift() : undefined;
  const { text, stats } = introParts(intro?.body ?? "");
  const wide = filledRows(sections.map((section) => isWideSection(section.body)));
  const cards = sections.map((section, index) => {
    const heading = section.heading === null ? "" : `<h2>${marked.parseInline(section.heading, { async: false })}</h2>`;
    return `<section class="card${wide[index] ? " wide" : ""}">${heading}${render(section.body)}</section>`;
  });
  const introOnly = cards.length === 0 && text.trim().length > 0;
  if (introOnly) cards.push(`<section class="card wide">${render(text)}</section>`);
  const introHtml = text.trim().length > 0 && !introOnly ? `<div class="intro">${render(text)}</div>` : "";
  const head = `<header class="page-head"><h1>${escapeHtml(title)}</h1>${introHtml}${meta}</header>`;
  const grid = cards.length === 0 ? "" : `<div class="grid">${cards.join("")}</div>`;
  return `${head}${stats.trim().length === 0 ? "" : render(stats)}${grid}`;
}

const SHARE_DESCRIPTION_LENGTH = 200;

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodedEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|([a-zA-Z]+));/gu, (entity, decimal, hex, name) => {
    const named = name === undefined ? undefined : NAMED_ENTITIES[name];
    if (named !== undefined) return named;
    const code = decimal === undefined ? (hex === undefined ? Number.NaN : Number.parseInt(hex, 16)) : Number(decimal);
    return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

function inlinePlainText(tokens: readonly Token[]): string {
  return tokens
    .map((token) => {
      if (token.type === "image" || token.type === "html" || isActionLink(token)) return "";
      if ("tokens" in token && Array.isArray(token.tokens)) return inlinePlainText(token.tokens);
      if (token.type === "br") return " ";
      return "text" in token && typeof token.text === "string" ? decodedEntities(token.text) : "";
    })
    .join("");
}

function shortened(text: string, length: number): string {
  const characters = Array.from(text);
  if (characters.length <= length) return text;
  const cut = characters.slice(0, length - 1).join("");
  const wordEnd = cut.lastIndexOf(" ");
  return `${(wordEnd > cut.length / 2 ? cut.slice(0, wordEnd) : cut).trimEnd()}…`;
}

function shareDescription(title: string, markdown: string): string | null {
  const intro = markdownSections(title, markdown)[0];
  if (intro?.heading !== null) return null;
  const paragraph = new Marked().lexer(introParts(intro.body).text).find((token) => token.type === "paragraph");
  if (paragraph === undefined || !("tokens" in paragraph) || !Array.isArray(paragraph.tokens)) return null;
  const text = inlinePlainText(paragraph.tokens).replace(/\s+/gu, " ").trim();
  return text.length === 0 ? null : shortened(text, SHARE_DESCRIPTION_LENGTH);
}

function shareMetaTags(title: string, description: string | null): string[] {
  const tags = [
    '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    '<meta name="twitter:card" content="summary">',
  ];
  if (description === null) return tags;
  const content = escapeHtml(description);
  return [
    `<meta name="description" content="${content}">`,
    ...tags,
    `<meta property="og:description" content="${content}">`,
  ];
}

function markdownDocument(title: string, markdown: string, meta: string, language: DashboardPageLanguage): string {
  const { locale, translate } = language;
  return [
    "<!doctype html>",
    `<html lang="${escapeHtml(locale)}" dir="${localeDirection(locale)}"><head><meta charset="utf-8">`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="${STATIC_PAGE_POLICY}">`,
    '<meta name="referrer" content="no-referrer">',
    `<title>${escapeHtml(title)}</title>`,
    ...shareMetaTags(title, shareDescription(title, markdown)),
    `<style>${PAGE_THEME_STYLE}${STATIC_PAGE_STYLE}${STATIC_CHART_STYLE}</style>`,
    "</head><body><main>",
    markdownBody(title, markdown, meta, translate),
    "</main></body></html>",
  ].join("\n");
}

export function withPageTheme(html: string): string {
  const style = `<style>${PAGE_THEME_STYLE}</style>`;
  const anchor = /<head(?:\s[^>]*)?>/iu.exec(html) ?? /^\s*<!doctype[^>]*>/iu.exec(html);
  if (anchor === null) return `${style}${html}`;
  const end = anchor.index + anchor[0].length;
  return `${html.slice(0, end)}${style}${html.slice(end)}`;
}

export interface PublishedDashboardPage {
  title: string;
  html: string;
  contentHash: string;
}

export function publishedDashboardPage(page: DashboardPage, language: DashboardPageLanguage): PublishedDashboardPage {
  const title = redactSecrets(page.title);
  const html =
    page.html === undefined
      ? markdownDocument(title, redactSecrets(page.markdown ?? ""), metaHtml(page, language), language)
      : withPageTheme(redactSecrets(page.html));
  const contentHash = createHash("sha256").update(title).update("\n").update(html).digest("hex");
  return { title, html, contentHash };
}
