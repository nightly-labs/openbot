import { unzipOfficeOptionalEntries, unzipOfficeXml } from "@openbot/contracts/office-zip";

const WORD_DOCUMENT_MAX_BLOCKS = 5000;
const WORD_DOCUMENT_MAX_IMAGES = 100;
const MAX_STYLE_DEPTH = 16;
const EMU_PER_PX = 9525;
const TWIPS_PER_PT = 20;
const DEFAULT_PAGE_WIDTH_PT = 612;
const DEFAULT_PAGE_HEIGHT_PT = 792;
const DEFAULT_MARGIN_PT = 72;

const DOCX_XML_ENTRY =
  /^word\/(?:document|styles|numbering|theme\/theme\d+|header\d*|footer\d*)\.xml$|^word\/_rels\/(?:document|header\d*|footer\d*)\.xml\.rels$/iu;
const DOCX_MEDIA_ENTRY = /^word\/media\/[^/]+\.(?:png|jpe?g|gif|webp|bmp)$/iu;

const RUN_CONTAINERS = new Set([
  "hyperlink",
  "ins",
  "moveTo",
  "smartTag",
  "fldSimple",
  "sdt",
  "sdtContent",
  "customXml",
  "dir",
  "bdo",
]);

const BLOCK_CONTAINERS = new Set(["sdt", "sdtContent", "customXml", "ins", "moveTo"]);
const OFF_VALUES = new Set(["0", "false", "off", "none"]);
const HIDDEN_BORDER_VALUES = new Set(["none", "nil"]);
const HEX_COLOR = /^[0-9a-f]{6}$/iu;
const SAFE_FONT_CHARACTERS = /[^a-zA-Z0-9\s-]/gu;
const SAFE_LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

const FALLBACK_THEME_COLORS: Record<string, string> = {
  dk1: "000000",
  dark1: "000000",
  text1: "000000",
  tx1: "000000",
  lt1: "FFFFFF",
  light1: "FFFFFF",
  background1: "FFFFFF",
  bg1: "FFFFFF",
  dk2: "44546A",
  dark2: "44546A",
  text2: "44546A",
  tx2: "44546A",
  lt2: "E7E6E6",
  light2: "E7E6E6",
  background2: "E7E6E6",
  bg2: "E7E6E6",
  accent1: "4472C4",
  accent2: "ED7D31",
  accent3: "A5A5A5",
  accent4: "FFC000",
  accent5: "5B9BD5",
  accent6: "70AD47",
  hlink: "0563C1",
  hyperlink: "0563C1",
  folhlink: "954F72",
  followedhyperlink: "954F72",
};

const HIGHLIGHT_COLORS: Record<string, string> = {
  yellow: "#FFF59D",
  green: "#C8E6C9",
  cyan: "#B2EBF2",
  magenta: "#F8BBD0",
  blue: "#BBDEFB",
  red: "#FFCDD2",
  darkblue: "#1E3A8A",
  darkcyan: "#0F766E",
  darkgreen: "#166534",
  darkmagenta: "#701A75",
  darkred: "#991B1B",
  darkyellow: "#854D0E",
  darkgray: "#52525B",
  lightgray: "#E4E4E7",
  black: "#141414",
  white: "#FFFFFF",
};

const MEDIA_MIME_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
};

type WordTextAlign = "left" | "center" | "right" | "justify";
export type WordListMarker = "disc" | "decimal" | "lower-alpha" | "upper-alpha" | "lower-roman" | "upper-roman";
type WordVerticalAlign = "top" | "middle" | "bottom";

interface WordImage {
  id: string;
  bytes: Uint8Array;
  mimeType: string;
  widthPx?: number;
  heightPx?: number;
  alt?: string;
}

export interface WordRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  vertAlign?: "superscript" | "subscript";
  color?: string;
  background?: string;
  fontSizePt?: number;
  fontFamily?: string;
  href?: string;
  image?: WordImage;
}

export interface WordParagraphStyle {
  align?: WordTextAlign;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
  lineHeight?: number;
  indentLeftPt?: number;
  indentRightPt?: number;
  indentFirstLinePt?: number;
  background?: string;
  borderBottom?: string;
  borderLeft?: string;
}

export interface WordCellParagraph {
  runs: WordRun[];
  style: WordParagraphStyle;
}

export interface WordTableCell {
  paragraphs: WordCellParagraph[];
  columnSpan: number;
  rowSpan: number;
  background?: string;
  darkBackground?: boolean;
  vAlign?: WordVerticalAlign;
  borderColor?: string;
}

export interface WordTableRow {
  cells: WordTableCell[];
  header: boolean;
}

export interface WordListItem {
  level: number;
  ordered: boolean;
  marker: WordListMarker;
  runs: WordRun[];
  style: WordParagraphStyle;
}

const WORD_HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

type WordHeadingLevel = (typeof WORD_HEADING_LEVELS)[number];

export type WordBlock =
  | { kind: "heading"; level: WordHeadingLevel; runs: WordRun[]; style: WordParagraphStyle }
  | { kind: "paragraph"; runs: WordRun[]; style: WordParagraphStyle }
  | { kind: "list"; ordered: boolean; marker: WordListMarker; items: WordListItem[] }
  | { kind: "table"; rows: WordTableRow[]; borders: boolean }
  | { kind: "rule"; color?: string };

export interface WordPage {
  blocks: WordBlock[];
}

export interface WordPageSetup {
  widthPt: number;
  heightPt: number;
  marginTopPt: number;
  marginRightPt: number;
  marginBottomPt: number;
  marginLeftPt: number;
}

export interface WordDocumentData {
  pages: WordPage[];
  blocks: WordBlock[];
  pageSetup: WordPageSetup;
  header: WordCellParagraph[];
  footer: WordCellParagraph[];
  truncated: boolean;
}

interface WordTheme {
  colors: Map<string, string>;
  majorFont?: string;
  minorFont?: string;
}

interface WordRelationship {
  target: string;
  type: string;
  external: boolean;
}

interface WordStyle {
  basedOn: string | null;
  headingLevel: number | null;
  numbering: Element | null;
  paragraphProperties: Element | null;
  runProperties: Element | null;
}

interface ParsedStyles {
  styles: Map<string, WordStyle>;
  defaultParagraphStyleId: string | null;
  defaultRunProperties: Element | null;
  defaultParagraphProperties: Element | null;
}

interface NumberingLevel {
  ordered: boolean;
  marker: WordListMarker;
}

interface OpenList {
  block: WordBlock;
  id: string;
}

interface DocumentContext {
  files: Record<string, Uint8Array>;
  theme: WordTheme;
  relationships: Map<string, WordRelationship>;
  styles: Map<string, WordStyle>;
  defaultParagraphStyleId: string | null;
  defaultRunProperties: Element | null;
  defaultParagraphProperties: Element | null;
  numbering: Map<string, Map<string, NumberingLevel>>;
  pages: WordPage[];
  currentBlocks: WordBlock[];
  openList: OpenList | null;
  units: number;
  imageCount: number;
  truncated: boolean;
}

function xmlDocument(bytes: Uint8Array | undefined): Document | null {
  if (!bytes) return null;
  const document = new DOMParser().parseFromString(new TextDecoder().decode(bytes), "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0) {
    throw new Error("The document contains invalid XML.");
  }
  return document;
}

function childElements(parent: Element, name?: string): Element[] {
  return Array.from(parent.children).filter((child) => name === undefined || child.localName === name);
}

function childElement(parent: Element | null | undefined, name: string): Element | null {
  if (!parent) return null;
  for (const child of Array.from(parent.children)) if (child.localName === name) return child;
  return null;
}

function attribute(element: Element | null | undefined, name: string): string | null {
  if (!element) return null;
  for (const item of Array.from(element.attributes)) if (item.localName === name) return item.value;
  return null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function toggleOn(properties: Element | null, name: string): boolean {
  return layeredToggle([properties], name);
}

function layeredToggle(layers: readonly (Element | null)[], name: string): boolean {
  for (const layer of layers) {
    const element = childElement(layer, name);
    if (!element) continue;
    const value = attribute(element, "val");
    return value === null || !OFF_VALUES.has(value.toLowerCase());
  }
  return false;
}

function parseHexColor(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim().replace(/^#/u, "");
  if (!HEX_COLOR.test(trimmed)) return null;
  return trimmed.toUpperCase();
}

function applyTintOrShade(hex: string, tintHex: string | null, shadeHex: string | null): string {
  let red = Number.parseInt(hex.slice(0, 2), 16);
  let green = Number.parseInt(hex.slice(2, 4), 16);
  let blue = Number.parseInt(hex.slice(4, 6), 16);
  if (tintHex && /^[0-9a-f]{2}$/iu.test(tintHex)) {
    const factor = Number.parseInt(tintHex, 16) / 255;
    red = Math.round(255 - (255 - red) * factor);
    green = Math.round(255 - (255 - green) * factor);
    blue = Math.round(255 - (255 - blue) * factor);
  }
  if (shadeHex && /^[0-9a-f]{2}$/iu.test(shadeHex)) {
    const factor = Number.parseInt(shadeHex, 16) / 255;
    red = Math.round(red * factor);
    green = Math.round(green * factor);
    blue = Math.round(blue * factor);
  }
  const channel = (value: number) => clamp(value, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

function isDarkHex(hexColor: string): boolean {
  const hex = parseHexColor(hexColor);
  if (!hex) return false;
  const red = Number.parseInt(hex.slice(0, 2), 16) / 255;
  const green = Number.parseInt(hex.slice(2, 4), 16) / 255;
  const blue = Number.parseInt(hex.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance < 0.42;
}

function parseTheme(document: Document | null): WordTheme {
  const colors = new Map<string, string>(Object.entries(FALLBACK_THEME_COLORS));
  if (!document) return { colors };
  const scheme = document.getElementsByTagNameNS("*", "clrScheme")[0];
  if (scheme) {
    for (const entry of childElements(scheme)) {
      const srgb = childElement(entry, "srgbClr");
      const sys = childElement(entry, "sysClr");
      const raw = parseHexColor(attribute(srgb, "val") ?? attribute(sys, "lastClr") ?? attribute(sys, "val"));
      if (!raw) continue;
      const key = entry.localName.toLowerCase();
      colors.set(key, raw);
      if (key === "dk1") {
        colors.set("dark1", raw);
        colors.set("text1", raw);
        colors.set("tx1", raw);
      } else if (key === "lt1") {
        colors.set("light1", raw);
        colors.set("background1", raw);
        colors.set("bg1", raw);
      } else if (key === "dk2") {
        colors.set("dark2", raw);
        colors.set("text2", raw);
        colors.set("tx2", raw);
      } else if (key === "lt2") {
        colors.set("light2", raw);
        colors.set("background2", raw);
        colors.set("bg2", raw);
      } else if (key === "hlink") {
        colors.set("hyperlink", raw);
      } else if (key === "folhlink") {
        colors.set("followedhyperlink", raw);
      }
    }
  }
  const fontScheme = document.getElementsByTagNameNS("*", "fontScheme")[0];
  const majorFont = sanitizeFontName(
    attribute(childElement(childElement(fontScheme, "majorFont"), "latin"), "typeface"),
  );
  const minorFont = sanitizeFontName(
    attribute(childElement(childElement(fontScheme, "minorFont"), "latin"), "typeface"),
  );
  return {
    colors,
    ...(majorFont ? { majorFont } : {}),
    ...(minorFont ? { minorFont } : {}),
  };
}

function resolveColorElement(element: Element | null, theme: WordTheme): string | undefined {
  if (!element) return undefined;
  const themeColor = attribute(element, "themeColor");
  if (themeColor) {
    const base = theme.colors.get(themeColor.toLowerCase());
    if (base) {
      return applyTintOrShade(base, attribute(element, "themeTint"), attribute(element, "themeShade"));
    }
  }
  const val = parseHexColor(attribute(element, "val"));
  return val ? `#${val}` : undefined;
}

function resolveShadingElement(element: Element | null, theme: WordTheme): string | undefined {
  if (!element) return undefined;
  const val = attribute(element, "val")?.toLowerCase();
  if (val === "nil") return undefined;
  const themeFill = attribute(element, "themeFill");
  if (themeFill) {
    const base = theme.colors.get(themeFill.toLowerCase());
    if (base) {
      return applyTintOrShade(base, attribute(element, "themeFillTint"), attribute(element, "themeFillShade"));
    }
  }
  const fill = parseHexColor(attribute(element, "fill"));
  return fill ? `#${fill}` : undefined;
}

function sanitizeFontName(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replaceAll(SAFE_FONT_CHARACTERS, " ").replaceAll(/\s+/gu, " ").trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

function resolveFontFamily(layers: readonly (Element | null)[], theme: WordTheme): string | undefined {
  for (const layer of layers) {
    const fonts = childElement(layer, "rFonts");
    if (!fonts) continue;
    const direct = sanitizeFontName(attribute(fonts, "ascii") ?? attribute(fonts, "hAnsi") ?? attribute(fonts, "cs"));
    if (direct) return direct;
    const themeAttr = attribute(fonts, "asciiTheme") ?? attribute(fonts, "hAnsiTheme");
    if (themeAttr) {
      if (themeAttr.startsWith("major") && theme.majorFont) return theme.majorFont;
      if (themeAttr.startsWith("minor") && theme.minorFont) return theme.minorFont;
    }
  }
  return undefined;
}

function resolveFontSizePt(layers: readonly (Element | null)[]): number | undefined {
  for (const layer of layers) {
    const size = childElement(layer, "sz");
    if (!size) continue;
    const halfPoints = Number(attribute(size, "val"));
    if (Number.isFinite(halfPoints) && halfPoints > 0) {
      return clamp(halfPoints / 2, 6, 72);
    }
  }
  return undefined;
}

function resolveRunColor(layers: readonly (Element | null)[], theme: WordTheme): string | undefined {
  for (const layer of layers) {
    const element = childElement(layer, "color");
    if (!element) continue;
    const rawVal = attribute(element, "val")?.toLowerCase();
    if (rawVal === "auto") return undefined;
    const resolved = resolveColorElement(element, theme);
    if (resolved) return resolved;
  }
  return undefined;
}

function resolveRunBackground(layers: readonly (Element | null)[], theme: WordTheme): string | undefined {
  for (const layer of layers) {
    const highlight = attribute(childElement(layer, "highlight"), "val")?.toLowerCase();
    if (highlight && highlight !== "none") {
      const color = HIGHLIGHT_COLORS[highlight];
      if (color) return color;
    }
    const shading = resolveShadingElement(childElement(layer, "shd"), theme);
    if (shading) return shading;
  }
  return undefined;
}

function resolveVertAlign(layers: readonly (Element | null)[]): "superscript" | "subscript" | undefined {
  for (const layer of layers) {
    const value = attribute(childElement(layer, "vertAlign"), "val")?.toLowerCase();
    if (value === "superscript" || value === "subscript") return value;
    if (value === "baseline") return undefined;
  }
  return undefined;
}

function parseRelationships(document: Document | null): Map<string, WordRelationship> {
  const relationships = new Map<string, WordRelationship>();
  if (!document) return relationships;
  for (const item of Array.from(document.getElementsByTagNameNS("*", "Relationship"))) {
    const id = attribute(item, "Id");
    const target = attribute(item, "Target");
    if (!id || !target) continue;
    relationships.set(id, {
      target,
      type: attribute(item, "Type") ?? "",
      external: attribute(item, "TargetMode")?.toLowerCase() === "external",
    });
  }
  return relationships;
}

function resolveWordPath(target: string): string | null {
  const normalized = target.replaceAll("\\", "/").replace(/^\/+/u, "");
  const parts = (normalized.startsWith("word/") ? normalized : `word/${normalized}`).split("/");
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (resolved.length === 0) return null;
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  const path = resolved.join("/");
  return path.startsWith("word/") ? path : null;
}

function safeHref(target: string): string | undefined {
  try {
    const url = new URL(target.trim());
    return SAFE_LINK_PROTOCOLS.has(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function headingLevelForName(name: string | null): number | null {
  if (!name) return null;
  const normalized = name.trim().toLowerCase();
  if (normalized === "title") return 1;
  const match = /^heading\s*([1-9])$/u.exec(normalized);
  return match?.[1] ? Number(match[1]) : null;
}

function outlineLevel(paragraphProperties: Element | null): number | null {
  const value = attribute(childElement(paragraphProperties, "outlineLvl"), "val");
  if (value === null) return null;
  const level = Number(value);
  return Number.isInteger(level) && level >= 0 && level < 9 ? level + 1 : null;
}

function parseStyles(document: Document | null): ParsedStyles {
  const styles = new Map<string, WordStyle>();
  if (!document) {
    return {
      styles,
      defaultParagraphStyleId: null,
      defaultRunProperties: null,
      defaultParagraphProperties: null,
    };
  }
  const docDefaults = document.getElementsByTagNameNS("*", "docDefaults")[0];
  const defaultRunProperties = childElement(childElement(docDefaults, "rPrDefault"), "rPr");
  const defaultParagraphProperties = childElement(childElement(docDefaults, "pPrDefault"), "pPr");
  let defaultParagraphStyleId: string | null = null;
  for (const style of Array.from(document.getElementsByTagNameNS("*", "style"))) {
    const type = attribute(style, "type");
    if (type !== "paragraph" && type !== "character") continue;
    const id = attribute(style, "styleId");
    if (!id) continue;
    const paragraphStyle = type === "paragraph";
    if (paragraphStyle && attribute(style, "default") === "1") {
      defaultParagraphStyleId = id;
    }
    const properties = paragraphStyle ? childElement(style, "pPr") : null;
    styles.set(id, {
      basedOn: attribute(childElement(style, "basedOn"), "val"),
      headingLevel: paragraphStyle
        ? (headingLevelForName(attribute(childElement(style, "name"), "val")) ?? outlineLevel(properties))
        : null,
      numbering: childElement(properties, "numPr"),
      paragraphProperties: properties,
      runProperties: childElement(style, "rPr"),
    });
  }
  return {
    styles,
    defaultParagraphStyleId,
    defaultRunProperties,
    defaultParagraphProperties,
  };
}

function listMarkerForFormat(format: string | null): NumberingLevel {
  switch (format) {
    case "decimal":
    case "decimalZero":
      return { ordered: true, marker: "decimal" };
    case "lowerLetter":
      return { ordered: true, marker: "lower-alpha" };
    case "upperLetter":
      return { ordered: true, marker: "upper-alpha" };
    case "lowerRoman":
      return { ordered: true, marker: "lower-roman" };
    case "upperRoman":
      return { ordered: true, marker: "upper-roman" };
    default:
      return { ordered: false, marker: "disc" };
  }
}

function parseNumbering(document: Document | null): Map<string, Map<string, NumberingLevel>> {
  const lists = new Map<string, Map<string, NumberingLevel>>();
  if (!document) return lists;
  const abstractLevels = new Map<string, Map<string, NumberingLevel>>();
  for (const abstract of Array.from(document.getElementsByTagNameNS("*", "abstractNum"))) {
    const id = attribute(abstract, "abstractNumId");
    if (id === null) continue;
    const levels = new Map<string, NumberingLevel>();
    for (const level of childElements(abstract, "lvl")) {
      const format = attribute(childElement(level, "numFmt"), "val");
      levels.set(attribute(level, "ilvl") ?? "0", listMarkerForFormat(format));
    }
    abstractLevels.set(id, levels);
  }
  for (const numbering of Array.from(document.getElementsByTagNameNS("*", "num"))) {
    const id = attribute(numbering, "numId");
    const abstractId = attribute(childElement(numbering, "abstractNumId"), "val");
    if (id !== null && abstractId !== null) {
      lists.set(id, abstractLevels.get(abstractId) ?? new Map());
    }
  }
  return lists;
}

function styleChain(context: DocumentContext, styleId: string | null): WordStyle[] {
  const chain: WordStyle[] = [];
  const seen = new Set<string>();
  let current = styleId;
  while (current && chain.length < MAX_STYLE_DEPTH && !seen.has(current)) {
    seen.add(current);
    const style = context.styles.get(current);
    if (!style) break;
    chain.push(style);
    current = style.basedOn;
  }
  return chain;
}

function paragraphStyleChain(context: DocumentContext, paragraph: Element): WordStyle[] {
  const explicitId = attribute(childElement(childElement(paragraph, "pPr"), "pStyle"), "val");
  if (explicitId) return styleChain(context, explicitId);
  return styleChain(context, context.defaultParagraphStyleId);
}

function resolveAlignment(layers: readonly (Element | null)[]): WordTextAlign | undefined {
  for (const layer of layers) {
    const value = attribute(childElement(layer, "jc"), "val")?.toLowerCase();
    if (!value) continue;
    if (value === "center") return "center";
    if (value === "right" || value === "end") return "right";
    if (value === "both" || value === "distribute") return "justify";
    if (value === "left" || value === "start") return "left";
  }
  return undefined;
}

function twipsToPt(raw: string | null): number | undefined {
  if (raw === null) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value / TWIPS_PER_PT : undefined;
}

function borderColorIfVisible(border: Element | null, theme: WordTheme): string | undefined {
  if (!border) return undefined;
  const val = attribute(border, "val")?.toLowerCase();
  if (!val || HIDDEN_BORDER_VALUES.has(val)) return undefined;
  const themeColor = attribute(border, "themeColor");
  if (themeColor) {
    const base = theme.colors.get(themeColor.toLowerCase());
    if (base) {
      return applyTintOrShade(base, attribute(border, "themeTint"), attribute(border, "themeShade"));
    }
  }
  const color = parseHexColor(attribute(border, "color"));
  return color ? `#${color}` : "#D4D4D8";
}

function resolveParagraphStyle(
  context: DocumentContext,
  properties: Element | null,
  chain: WordStyle[],
): WordParagraphStyle {
  const layers = [properties, ...chain.map((style) => style.paragraphProperties), context.defaultParagraphProperties];
  const style: WordParagraphStyle = {};
  const align = resolveAlignment(layers);
  if (align) style.align = align;

  for (const layer of layers) {
    const spacing = childElement(layer, "spacing");
    if (!spacing) continue;
    if (style.spaceBeforePt === undefined) {
      const before = twipsToPt(attribute(spacing, "before"));
      if (before !== undefined && before >= 0) style.spaceBeforePt = clamp(before, 0, 72);
    }
    if (style.spaceAfterPt === undefined) {
      const after = twipsToPt(attribute(spacing, "after"));
      if (after !== undefined && after >= 0) style.spaceAfterPt = clamp(after, 0, 72);
    }
    if (style.lineHeight === undefined) {
      const line = Number(attribute(spacing, "line"));
      const rule = attribute(spacing, "lineRule") ?? "auto";
      if (Number.isFinite(line) && line > 0 && rule === "auto") {
        style.lineHeight = clamp(line / 240, 1.05, 2.4);
      }
    }
  }

  for (const layer of layers) {
    const ind = childElement(layer, "ind");
    if (!ind) continue;
    if (style.indentLeftPt === undefined) {
      const left = twipsToPt(attribute(ind, "left") ?? attribute(ind, "start"));
      if (left !== undefined && left > 0) style.indentLeftPt = clamp(left, 0, 180);
    }
    if (style.indentRightPt === undefined) {
      const right = twipsToPt(attribute(ind, "right") ?? attribute(ind, "end"));
      if (right !== undefined && right > 0) style.indentRightPt = clamp(right, 0, 180);
    }
    if (style.indentFirstLinePt === undefined) {
      const firstLine = twipsToPt(attribute(ind, "firstLine"));
      if (firstLine !== undefined && firstLine > 0) style.indentFirstLinePt = clamp(firstLine, 0, 72);
    }
  }

  for (const layer of layers) {
    const background = resolveShadingElement(childElement(layer, "shd"), context.theme);
    if (background) {
      style.background = background;
      break;
    }
  }

  for (const layer of layers) {
    const borders = childElement(layer, "pBdr");
    if (!borders) continue;
    if (style.borderBottom === undefined) {
      const bottom = borderColorIfVisible(childElement(borders, "bottom"), context.theme);
      if (bottom) style.borderBottom = bottom;
    }
    if (style.borderLeft === undefined) {
      const left = borderColorIfVisible(childElement(borders, "left") ?? childElement(borders, "start"), context.theme);
      if (left) style.borderLeft = left;
    }
  }

  return style;
}

function runLayers(context: DocumentContext, run: Element, paragraphChain: WordStyle[]): (Element | null)[] {
  const properties = childElement(run, "rPr");
  const characterChain = styleChain(context, attribute(childElement(properties, "rStyle"), "val"));
  return [
    properties,
    ...characterChain.map((style) => style.runProperties),
    ...paragraphChain.map((style) => style.runProperties),
    context.defaultRunProperties,
  ];
}

function extractDrawingImage(context: DocumentContext, drawing: Element): WordImage | null {
  if (context.imageCount >= WORD_DOCUMENT_MAX_IMAGES) return null;
  const blip = drawing.getElementsByTagNameNS("*", "blip")[0];
  const embedId = attribute(blip, "embed");
  if (!embedId) return null;
  const relationship = context.relationships.get(embedId);
  if (!relationship || relationship.external) return null;
  const mediaPath = resolveWordPath(relationship.target);
  if (!mediaPath) return null;
  const bytes = context.files[mediaPath];
  if (!bytes || bytes.byteLength === 0) return null;
  const extension = mediaPath.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = MEDIA_MIME_TYPES[extension];
  if (!mimeType) return null;
  const extent = drawing.getElementsByTagNameNS("*", "extent")[0];
  const cx = Number(attribute(extent, "cx"));
  const cy = Number(attribute(extent, "cy"));
  const widthPx = Number.isFinite(cx) && cx > 0 ? Math.round(clamp(cx / EMU_PER_PX, 16, 1600)) : undefined;
  const heightPx = Number.isFinite(cy) && cy > 0 ? Math.round(clamp(cy / EMU_PER_PX, 16, 1600)) : undefined;
  const docPr = drawing.getElementsByTagNameNS("*", "docPr")[0];
  const alt = attribute(docPr, "descr") ?? attribute(docPr, "title") ?? attribute(docPr, "name") ?? undefined;
  context.imageCount += 1;
  return {
    id: `${embedId}-${context.imageCount}`,
    bytes,
    mimeType,
    ...(widthPx !== undefined ? { widthPx } : {}),
    ...(heightPx !== undefined ? { heightPx } : {}),
    ...(alt ? { alt } : {}),
  };
}

interface CollectedRunsResult {
  runs: WordRun[];
  hasPageBreak: boolean;
}

function makeTextRun(
  context: DocumentContext,
  layers: (Element | null)[],
  text: string,
  href: string | undefined,
): WordRun {
  const color = resolveRunColor(layers, context.theme);
  const background = resolveRunBackground(layers, context.theme);
  const fontSizePt = resolveFontSizePt(layers);
  const fontFamily = resolveFontFamily(layers, context.theme);
  const vertAlign = resolveVertAlign(layers);
  return {
    text,
    bold: layeredToggle(layers, "b"),
    italic: layeredToggle(layers, "i"),
    underline: layeredToggle(layers, "u"),
    strike: layeredToggle(layers, "strike") || layeredToggle(layers, "dstrike"),
    ...(vertAlign ? { vertAlign } : {}),
    ...(color ? { color } : {}),
    ...(background ? { background } : {}),
    ...(fontSizePt !== undefined ? { fontSizePt } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...(href ? { href } : {}),
  };
}

function collectRuns(
  context: DocumentContext,
  parent: Element,
  paragraphChain: WordStyle[],
  runs: WordRun[],
  href: string | undefined,
): boolean {
  let hasPageBreak = false;
  for (const child of Array.from(parent.children)) {
    if (child.localName === "r") {
      const layers = runLayers(context, child, paragraphChain);
      let text = "";
      const flushText = () => {
        if (!text) return;
        runs.push(makeTextRun(context, layers, text, href));
        text = "";
      };
      for (const piece of Array.from(child.children)) {
        switch (piece.localName) {
          case "t":
            text += piece.textContent ?? "";
            break;
          case "tab":
            text += "\t";
            break;
          case "br":
            if (attribute(piece, "type") === "page") {
              hasPageBreak = true;
            } else {
              text += "\n";
            }
            break;
          case "cr":
            text += "\n";
            break;
          case "noBreakHyphen":
            text += "-";
            break;
          case "drawing": {
            flushText();
            const image = extractDrawingImage(context, piece);
            if (image) {
              runs.push({
                text: "",
                bold: false,
                italic: false,
                underline: false,
                strike: false,
                ...(href ? { href } : {}),
                image,
              });
            }
            break;
          }
        }
      }
      flushText();
    } else if (child.localName === "hyperlink") {
      const relId = attribute(child, "id");
      const rel = relId ? context.relationships.get(relId) : undefined;
      const linkHref = rel?.external ? safeHref(rel.target) : undefined;
      if (collectRuns(context, child, paragraphChain, runs, linkHref ?? href)) {
        hasPageBreak = true;
      }
    } else if (RUN_CONTAINERS.has(child.localName)) {
      if (collectRuns(context, child, paragraphChain, runs, href)) {
        hasPageBreak = true;
      }
    }
  }
  return hasPageBreak;
}

function sameFormat(left: WordRun, right: WordRun): boolean {
  return (
    !left.image &&
    !right.image &&
    left.bold === right.bold &&
    left.italic === right.italic &&
    left.underline === right.underline &&
    left.strike === right.strike &&
    left.vertAlign === right.vertAlign &&
    left.color === right.color &&
    left.background === right.background &&
    left.fontSizePt === right.fontSizePt &&
    left.fontFamily === right.fontFamily &&
    left.href === right.href
  );
}

function paragraphRuns(context: DocumentContext, paragraph: Element, chain: WordStyle[]): CollectedRunsResult {
  const runs: WordRun[] = [];
  const hasPageBreak = collectRuns(context, paragraph, chain, runs, undefined);
  const merged: WordRun[] = [];
  for (const run of runs) {
    const previous = merged.at(-1);
    if (previous && sameFormat(previous, run)) {
      previous.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return { runs: merged, hasPageBreak };
}

function hasContent(runs: WordRun[]): boolean {
  return runs.some((run) => run.image !== undefined || run.text.trim().length > 0);
}

function headingLevel(properties: Element | null, chain: WordStyle[]) {
  const level = outlineLevel(properties) ?? chain.find((style) => style.headingLevel !== null)?.headingLevel ?? null;
  if (level === null) return null;
  return WORD_HEADING_LEVELS[Math.min(Math.max(level, 1), 6) - 1] ?? null;
}

function numberingValue(properties: Element | null, chain: WordStyle[], name: string): string | null {
  const direct = attribute(childElement(childElement(properties, "numPr"), name), "val");
  if (direct !== null) return direct;
  for (const style of chain) {
    const value = attribute(childElement(style.numbering, name), "val");
    if (value !== null) return value;
  }
  return null;
}

function listMembership(
  context: DocumentContext,
  properties: Element | null,
  chain: WordStyle[],
): { id: string; level: number; ordered: boolean; marker: WordListMarker } | null {
  const id = numberingValue(properties, chain, "numId");
  if (id === null || id === "0") return null;
  const levelKey = numberingValue(properties, chain, "ilvl") ?? "0";
  const levelNum = Number(levelKey);
  const level = Number.isInteger(levelNum) && levelNum >= 0 ? Math.min(levelNum, 5) : 0;
  const info = context.numbering.get(id)?.get(levelKey) ?? { ordered: false, marker: "disc" as const };
  return { id, level, ordered: info.ordered, marker: info.marker };
}

function reserveUnit(context: DocumentContext): boolean {
  if (context.units >= WORD_DOCUMENT_MAX_BLOCKS) {
    context.truncated = true;
    return false;
  }
  context.units += 1;
  return true;
}

function pushPageBreak(context: DocumentContext): void {
  if (context.currentBlocks.length === 0) return;
  context.pages.push({ blocks: context.currentBlocks });
  context.currentBlocks = [];
  context.openList = null;
}

function addListItem(
  context: DocumentContext,
  list: { id: string; level: number; ordered: boolean; marker: WordListMarker },
  runs: WordRun[],
  style: WordParagraphStyle,
): void {
  const previous = context.currentBlocks.at(-1);
  if (
    previous?.kind === "list" &&
    previous === context.openList?.block &&
    context.openList.id === list.id &&
    (list.level > 0 || previous.ordered === list.ordered)
  ) {
    previous.items.push({ level: list.level, ordered: list.ordered, marker: list.marker, runs, style });
    return;
  }
  const block: WordBlock = {
    kind: "list",
    ordered: list.ordered,
    marker: list.marker,
    items: [{ level: list.level, ordered: list.ordered, marker: list.marker, runs, style }],
  };
  context.currentBlocks.push(block);
  context.openList = { block, id: list.id };
}

function addParagraph(context: DocumentContext, paragraph: Element): void {
  const properties = childElement(paragraph, "pPr");
  if (toggleOn(properties, "pageBreakBefore")) {
    pushPageBreak(context);
  }
  const chain = paragraphStyleChain(context, paragraph);
  const { runs, hasPageBreak } = paragraphRuns(context, paragraph, chain);
  const style = resolveParagraphStyle(context, properties, chain);
  const hasSectBreak = childElement(properties, "sectPr") !== null;

  if (!hasContent(runs)) {
    if (style.borderBottom && reserveUnit(context)) {
      context.currentBlocks.push({ kind: "rule", color: style.borderBottom });
      context.openList = null;
    }
    if (hasPageBreak || hasSectBreak) pushPageBreak(context);
    return;
  }

  if (!reserveUnit(context)) return;

  const level = headingLevel(properties, chain);
  if (level !== null) {
    context.currentBlocks.push({ kind: "heading", level, runs, style });
    context.openList = null;
  } else {
    const list = listMembership(context, properties, chain);
    if (list === null) {
      context.currentBlocks.push({ kind: "paragraph", runs, style });
      context.openList = null;
    } else {
      addListItem(context, list, runs, style);
    }
  }

  if (hasPageBreak || hasSectBreak) pushPageBreak(context);
}

function cellParagraphs(context: DocumentContext, parent: Element, paragraphs: WordCellParagraph[]): void {
  for (const child of childElements(parent)) {
    if (context.truncated) return;
    if (child.localName === "p") {
      const chain = paragraphStyleChain(context, child);
      const { runs } = paragraphRuns(context, child, chain);
      if (hasContent(runs) && reserveUnit(context)) {
        paragraphs.push({
          runs,
          style: resolveParagraphStyle(context, childElement(child, "pPr"), chain),
        });
      }
    } else if (child.localName === "tbl") {
      for (const row of tableRows(child)) {
        for (const cell of rowCells(row)) cellParagraphs(context, cell, paragraphs);
      }
    } else if (BLOCK_CONTAINERS.has(child.localName)) {
      cellParagraphs(context, child, paragraphs);
    }
  }
}

function tableRows(table: Element): Element[] {
  return childElements(table).flatMap((child) =>
    child.localName === "tr" ? [child] : BLOCK_CONTAINERS.has(child.localName) ? tableRows(child) : [],
  );
}

function rowCells(row: Element): Element[] {
  return childElements(row).flatMap((child) =>
    child.localName === "tc" ? [child] : BLOCK_CONTAINERS.has(child.localName) ? rowCells(child) : [],
  );
}

function tableHasVisibleBorders(table: Element): boolean {
  const borders = childElement(childElement(table, "tblPr"), "tblBorders");
  if (!borders) return true;
  const sides = childElements(borders);
  if (sides.length === 0) return true;
  return sides.some((side) => {
    const val = attribute(side, "val")?.toLowerCase();
    return val !== undefined && !HIDDEN_BORDER_VALUES.has(val);
  });
}

function resolveCellVerticalAlign(tcPr: Element | null): WordVerticalAlign | undefined {
  const value = attribute(childElement(tcPr, "vAlign"), "val")?.toLowerCase();
  if (value === "center") return "middle";
  if (value === "top" || value === "bottom") return value;
  return undefined;
}

function resolveCellBorderColor(tcPr: Element | null, theme: WordTheme): string | undefined {
  const borders = childElement(tcPr, "tcBorders");
  if (!borders) return undefined;
  for (const side of ["top", "bottom", "left", "right"]) {
    const color = borderColorIfVisible(childElement(borders, side), theme);
    if (color) return color;
  }
  return undefined;
}

function addTable(context: DocumentContext, table: Element): void {
  const rows: WordTableRow[] = [];
  const activeVerticalMerges = new Map<number, WordTableCell>();
  const borders = tableHasVisibleBorders(table);

  for (const row of tableRows(table)) {
    if (!reserveUnit(context)) break;
    const cells: WordTableCell[] = [];
    let columnIndex = 0;

    for (const cellElement of rowCells(row)) {
      const tcPr = childElement(cellElement, "tcPr");
      const rawSpan = Number(attribute(childElement(tcPr, "gridSpan"), "val"));
      const columnSpan = Number.isInteger(rawSpan) && rawSpan > 1 ? rawSpan : 1;
      const vMerge = childElement(tcPr, "vMerge");
      const vMergeVal = attribute(vMerge, "val")?.toLowerCase();

      if (vMerge && vMergeVal !== "restart") {
        const anchor = activeVerticalMerges.get(columnIndex);
        if (anchor) {
          anchor.rowSpan += 1;
          columnIndex += columnSpan;
          continue;
        }
      }

      const paragraphs: WordCellParagraph[] = [];
      cellParagraphs(context, cellElement, paragraphs);
      const background = resolveShadingElement(childElement(tcPr, "shd"), context.theme);
      const vAlign = resolveCellVerticalAlign(tcPr);
      const borderColor = resolveCellBorderColor(tcPr, context.theme);
      const cell: WordTableCell = {
        paragraphs,
        columnSpan,
        rowSpan: 1,
        ...(background ? { background, darkBackground: isDarkHex(background) } : {}),
        ...(vAlign ? { vAlign } : {}),
        ...(borderColor ? { borderColor } : {}),
      };

      for (let offset = 0; offset < columnSpan; offset += 1) {
        if (vMerge && vMergeVal === "restart") {
          activeVerticalMerges.set(columnIndex + offset, cell);
        } else {
          activeVerticalMerges.delete(columnIndex + offset);
        }
      }
      cells.push(cell);
      columnIndex += columnSpan;
    }

    rows.push({ cells, header: toggleOn(childElement(row, "trPr"), "tblHeader") });
  }

  if (rows.length > 0) {
    context.currentBlocks.push({ kind: "table", rows, borders });
    context.openList = null;
  }
}

function addBlocks(context: DocumentContext, parent: Element): void {
  for (const child of childElements(parent)) {
    if (context.truncated) return;
    if (child.localName === "p") {
      addParagraph(context, child);
    } else if (child.localName === "tbl") {
      addTable(context, child);
    } else if (BLOCK_CONTAINERS.has(child.localName)) {
      addBlocks(context, child);
    }
  }
}

function parsePageSetup(body: Element): WordPageSetup {
  const sectPr = childElement(body, "sectPr");
  const pgSz = childElement(sectPr, "pgSz");
  const pgMar = childElement(sectPr, "pgMar");
  const widthPt = twipsToPt(attribute(pgSz, "w"));
  const heightPt = twipsToPt(attribute(pgSz, "h"));
  const marginTopPt = twipsToPt(attribute(pgMar, "top"));
  const marginRightPt = twipsToPt(attribute(pgMar, "right"));
  const marginBottomPt = twipsToPt(attribute(pgMar, "bottom"));
  const marginLeftPt = twipsToPt(attribute(pgMar, "left"));
  return {
    widthPt: widthPt && widthPt > 0 ? clamp(widthPt, 240, 1440) : DEFAULT_PAGE_WIDTH_PT,
    heightPt: heightPt && heightPt > 0 ? clamp(heightPt, 240, 1800) : DEFAULT_PAGE_HEIGHT_PT,
    marginTopPt: marginTopPt !== undefined && marginTopPt >= 0 ? clamp(marginTopPt, 18, 144) : DEFAULT_MARGIN_PT,
    marginRightPt:
      marginRightPt !== undefined && marginRightPt >= 0 ? clamp(marginRightPt, 18, 144) : DEFAULT_MARGIN_PT,
    marginBottomPt:
      marginBottomPt !== undefined && marginBottomPt >= 0 ? clamp(marginBottomPt, 18, 144) : DEFAULT_MARGIN_PT,
    marginLeftPt: marginLeftPt !== undefined && marginLeftPt >= 0 ? clamp(marginLeftPt, 18, 144) : DEFAULT_MARGIN_PT,
  };
}

function parseHeaderOrFooter(
  context: DocumentContext,
  body: Element,
  referenceName: "headerReference" | "footerReference",
): WordCellParagraph[] {
  const sectPr = childElement(body, "sectPr");
  if (!sectPr) return [];
  const references = childElements(sectPr, referenceName);
  const chosen =
    references.find((item) => {
      const type = attribute(item, "type");
      return !type || type === "default";
    }) ?? references[0];
  const relId = attribute(chosen, "id");
  if (!relId) return [];
  const rel = context.relationships.get(relId);
  if (!rel || rel.external) return [];
  const path = resolveWordPath(rel.target);
  if (!path) return [];
  let part: Document | null = null;
  try {
    part = xmlDocument(context.files[path]);
  } catch {
    return [];
  }
  const root = part?.documentElement;
  if (!root) return [];
  const fileName = path.slice("word/".length);
  let partRelationshipsDocument: Document | null = null;
  try {
    partRelationshipsDocument = xmlDocument(context.files[`word/_rels/${fileName}.rels`]);
  } catch {
    partRelationshipsDocument = null;
  }
  const partContext: DocumentContext = {
    ...context,
    relationships: parseRelationships(partRelationshipsDocument),
  };
  const paragraphs: WordCellParagraph[] = [];
  for (const child of childElements(root, "p")) {
    const chain = paragraphStyleChain(partContext, child);
    const { runs } = paragraphRuns(partContext, child, chain);
    if (hasContent(runs)) {
      paragraphs.push({
        runs,
        style: resolveParagraphStyle(partContext, childElement(child, "pPr"), chain),
      });
    }
  }
  context.imageCount = partContext.imageCount;
  return paragraphs;
}

export function parseWordDocument(bytes: Uint8Array): WordDocumentData {
  const xmlFiles = unzipOfficeXml(bytes, DOCX_XML_ENTRY);
  const mediaFiles = unzipOfficeOptionalEntries(bytes, DOCX_MEDIA_ENTRY);
  const files = { ...mediaFiles, ...xmlFiles };
  const document = xmlDocument(files["word/document.xml"]);
  const body = document ? document.getElementsByTagNameNS("*", "body")[0] : undefined;
  if (!body) throw new Error("The document has no readable body.");

  const themeEntry = Object.keys(files).find((key) => /^word\/theme\/theme\d+\.xml$/iu.test(key));
  let themeDocument: Document | null = null;
  if (themeEntry) {
    try {
      themeDocument = xmlDocument(files[themeEntry]);
    } catch {
      themeDocument = null;
    }
  }

  let relationshipsDocument: Document | null = null;
  try {
    relationshipsDocument = xmlDocument(files["word/_rels/document.xml.rels"]);
  } catch {
    relationshipsDocument = null;
  }

  const parsedStyles = parseStyles(xmlDocument(files["word/styles.xml"]));
  const context: DocumentContext = {
    files,
    theme: parseTheme(themeDocument),
    relationships: parseRelationships(relationshipsDocument),
    styles: parsedStyles.styles,
    defaultParagraphStyleId: parsedStyles.defaultParagraphStyleId,
    defaultRunProperties: parsedStyles.defaultRunProperties,
    defaultParagraphProperties: parsedStyles.defaultParagraphProperties,
    numbering: parseNumbering(xmlDocument(files["word/numbering.xml"])),
    pages: [],
    currentBlocks: [],
    openList: null,
    units: 0,
    imageCount: 0,
    truncated: false,
  };

  addBlocks(context, body);
  if (context.currentBlocks.length > 0 || context.pages.length === 0) {
    context.pages.push({ blocks: context.currentBlocks });
  }

  const blocks = context.pages.flatMap((page) => page.blocks);
  return {
    pages: context.pages,
    blocks,
    pageSetup: parsePageSetup(body),
    header: parseHeaderOrFooter(context, body, "headerReference"),
    footer: parseHeaderOrFooter(context, body, "footerReference"),
    truncated: context.truncated,
  };
}
