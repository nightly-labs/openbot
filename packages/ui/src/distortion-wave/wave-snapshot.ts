/**
 * Port of distortion-waves 0.1.0 (https://libraries.dev/waves).
 *
 * MIT License. Copyright (c) 2026 Jakub Antalik. Permission is hereby granted, free of charge, to
 * any person obtaining a copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation the rights to use,
 * copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
 * KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 * FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
 * BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const EXCLUDED_PROPERTY = new RegExp(
  `^(?:${[
    "animation",
    "transition",
    "view-timeline",
    "scroll-timeline",
    "timeline-scope",
    "view-transition",
    "scroll-behavior",
    "scroll-snap",
    "scroll-margin",
    "scroll-padding",
    "scroll-marker",
    "scroll-target",
    "overscroll-behavior",
    "anchor-",
    "position-anchor",
    "position-area",
    "position-try",
    "position-visibility",
    "cursor$",
    "pointer-events$",
    "user-select$",
    "-webkit-user-",
    "-moz-user-",
    "touch-action$",
    "will-change$",
    "resize$",
    "caret-",
    "interactivity$",
    "app-region$",
    "-webkit-app-region$",
    "-webkit-tap-highlight",
    "orphans$",
    "widows$",
    "page",
    "break-",
    "speak",
    "interpolate-size$",
    "field-sizing$",
    "reading-flow$",
    "reading-order$",
    "-moz-window",
    "-moz-force-broken",
    "-moz-context-properties$",
    "-moz-orient$",
    "-webkit-line-grid",
    "-webkit-nbsp-mode",
    "-webkit-cursor",
    "-webkit-touch-callout",
  ].join("|")})`,
);
const LOGICAL_PROPERTY = /(?:^|-)(?:block|inline)(?:-|$)|^border-(?:start|end)-(?:start|end)-radius$/;
const INHERITED_PROPERTIES = new Set(
  "border-collapse border-spacing caption-side color color-scheme direction empty-cells font-family font-feature-settings font-kerning font-language-override font-optical-sizing font-palette font-size font-size-adjust font-stretch font-width font-style font-synthesis-weight font-synthesis-style font-synthesis-small-caps font-synthesis-position font-variant-alternates font-variant-caps font-variant-east-asian font-variant-emoji font-variant-ligatures font-variant-numeric font-variant-position font-variation-settings font-weight forced-color-adjust hanging-punctuation hyphenate-character hyphenate-limit-chars hyphens image-orientation image-rendering letter-spacing line-break line-height line-height-step list-style-image list-style-position list-style-type math-depth math-shift math-style overflow-wrap paint-order print-color-adjust quotes ruby-align ruby-position tab-size text-align text-align-last text-anchor text-autospace text-combine-upright text-decoration-skip-ink text-emphasis-color text-emphasis-position text-emphasis-style text-indent text-justify text-orientation text-rendering text-shadow text-size-adjust text-spacing-trim text-transform text-underline-offset text-underline-position text-wrap-mode text-wrap-style text-wrap white-space-collapse white-space visibility word-break word-spacing writing-mode fill fill-opacity fill-rule stroke stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width clip-rule color-interpolation color-interpolation-filters color-rendering shape-rendering marker-start marker-mid marker-end -webkit-font-smoothing -moz-osx-font-smoothing -webkit-text-fill-color -webkit-text-stroke-color -webkit-text-stroke-width -webkit-text-security -webkit-locale -webkit-rtl-ordering -webkit-text-orientation -webkit-writing-mode -webkit-line-break -webkit-border-horizontal-spacing -webkit-border-vertical-spacing -webkit-print-color-adjust -webkit-text-decorations-in-effect -webkit-text-size-adjust -webkit-hyphenate-character -webkit-text-emphasis-color -webkit-text-emphasis-position -webkit-text-emphasis-style -webkit-text-combine -webkit-ruby-position -webkit-text-zoom -webkit-box-direction -webkit-user-modify -moz-text-size-adjust -moz-tab-size -moz-box-direction -webkit-hyphens -webkit-text-underline-position -webkit-font-kerning -webkit-font-feature-settings".split(
    " ",
  ),
);
const CURRENT_COLOR_PROPERTIES = new Set([
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "column-rule-color",
  "-webkit-text-decoration-color",
]);
const SKIPPED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "link",
  "meta",
  "title",
  "head",
  "base",
  "source",
  "track",
  "param",
  "datalist",
]);
const VOID_TAGS = new Set(["area", "br", "col", "embed", "hr", "img", "input", "wbr"]);
const TAG_NAME = /^[A-Za-z_][\w.-]*$/;
const SVG_ATTRIBUTE_NAME = /^(?:(?:xlink|xml):)?[A-Za-z_][\w.-]*$/;
const GLOBAL_ATTRIBUTES = ["dir", "lang"];
const TAG_ATTRIBUTES = new Map<string, string[]>([
  ["input", ["type", "placeholder", "disabled", "min", "max", "step", "size", "multiple", "readonly"]],
  ["textarea", ["placeholder", "rows", "cols", "disabled", "readonly"]],
  ["select", ["multiple", "size", "disabled"]],
  ["button", ["disabled", "type"]],
  ["option", ["disabled", "label"]],
  ["optgroup", ["disabled", "label"]],
  ["progress", ["value", "max"]],
  ["meter", ["value", "min", "max", "low", "high", "optimum"]],
  ["td", ["colspan", "rowspan"]],
  ["th", ["colspan", "rowspan"]],
  ["col", ["span"]],
  ["colgroup", ["span"]],
  ["ol", ["start", "reversed", "type"]],
  ["li", ["value"]],
  ["details", ["open"]],
  ["dialog", ["open"]],
]);
const BORDER_PROPERTY = /^border-(?:top|right|bottom|left)-(?:width|style|color)$/;
const BACKGROUND_PROPERTY = /^background-(?:color|image)$/;
const PADDING_PROPERTY = /^padding-(?:top|right|bottom|left)$/;

interface StyleFrame {
  frame: HTMLIFrameElement;
  win: Window;
  doc: Document;
  hidden: HTMLElement;
  svg: Element;
}

interface StyleProperties {
  inherited: string[];
  other: string[];
  currentColorDefault: boolean[];
  colorIndex: number;
  fontFamilyIndex: number;
  transformIndex: number;
  transformOriginIndex: number;
  perspectiveOriginIndex: number;
  appearanceIndex: number;
  controlBoxIndices: number[];
  isControlBox: boolean[];
}

interface TagStyle {
  inherited: string[];
  other: string[];
}

interface StyleContext {
  frame: StyleFrame;
  properties: StyleProperties;
  plainDiv: TagStyle;
}

let styleFrame: StyleFrame | null = null;
let styleProperties: StyleProperties | null = null;
const tagStyles = new Map<string, TagStyle>();

function readStyleProperties(frame: StyleFrame): StyleProperties {
  const probe = frame.doc.createElement("div");
  frame.hidden.appendChild(probe);
  const computed = frame.win.getComputedStyle(probe);
  const inherited: string[] = [];
  const other: string[] = [];
  for (let index = 0; index < computed.length; index++) {
    const name = computed.item(index);
    if (name.startsWith("--") || EXCLUDED_PROPERTY.test(name) || LOGICAL_PROPERTY.test(name)) continue;
    (INHERITED_PROPERTIES.has(name) ? inherited : other).push(name);
  }
  probe.remove();
  const appearanceIndex = other.indexOf("appearance");
  const isBorderOrBackground = (name: string) => BORDER_PROPERTY.test(name) || BACKGROUND_PROPERTY.test(name);
  return {
    inherited,
    other,
    currentColorDefault: other.map((name) => CURRENT_COLOR_PROPERTIES.has(name)),
    colorIndex: inherited.indexOf("color"),
    fontFamilyIndex: inherited.indexOf("font-family"),
    transformIndex: other.indexOf("transform"),
    transformOriginIndex: other.indexOf("transform-origin"),
    perspectiveOriginIndex: other.indexOf("perspective-origin"),
    appearanceIndex: appearanceIndex < 0 ? other.indexOf("-webkit-appearance") : appearanceIndex,
    controlBoxIndices: other
      .map((name, index) => (isBorderOrBackground(name) ? index : -1))
      .filter((index) => index >= 0),
    isControlBox: other.map((name) => isBorderOrBackground(name) || PADDING_PROPERTY.test(name)),
  };
}

function frameIsLive(frame: StyleFrame | null): frame is StyleFrame {
  return Boolean(frame?.frame.isConnected && frame.frame.contentDocument === frame.doc && frame.hidden.isConnected);
}

function openStyleFrame(): StyleFrame | null {
  styleFrame?.frame.remove();
  styleFrame = null;
  tagStyles.clear();
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.setAttribute("tabindex", "-1");
  iframe.setAttribute("data-dw-skip", "");
  iframe.style.cssText =
    "position:fixed;left:0;top:0;width:0;height:0;border:0;margin:0;padding:0;visibility:hidden;pointer-events:none;";
  (document.body ?? document.documentElement).appendChild(iframe);
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return null;
  }
  doc.open();
  doc.write(
    `<!doctype html><html><head></head><body><div id="h" style="display:none"><svg xmlns="${SVG_NAMESPACE}"></svg></div></body></html>`,
  );
  doc.close();
  const hidden = doc.getElementById("h");
  const svg = hidden?.firstElementChild;
  if (!hidden || !svg) {
    iframe.remove();
    return null;
  }
  return { frame: iframe, win, doc, hidden, svg };
}

function prepareStyleContext(): StyleContext | null {
  if (!frameIsLive(styleFrame)) {
    if (typeof document === "undefined") return null;
    styleFrame = openStyleFrame();
  }
  const frame = styleFrame;
  if (!frame) return null;
  if (!styleProperties?.inherited.length) styleProperties = readStyleProperties(frame);
  const properties = styleProperties;
  return { frame, properties, plainDiv: tagStyle(frame, properties, "div", XHTML_NAMESPACE, "") };
}

function tagStyle(
  frame: StyleFrame,
  properties: StyleProperties,
  tag: string,
  namespace: string | null,
  type: string,
): TagStyle {
  const isSvg = namespace === SVG_NAMESPACE;
  const key = isSvg ? `svg:${tag}` : type ? `${tag}:${type}` : tag;
  const cached = tagStyles.get(key);
  if (cached) return cached;
  let element: Element;
  try {
    element = isSvg ? frame.doc.createElementNS(SVG_NAMESPACE, tag) : frame.doc.createElement(tag);
  } catch {
    element = frame.doc.createElement("span");
  }
  if (type) element.setAttribute("type", type);
  (isSvg && tag !== "svg" ? frame.svg : frame.hidden).appendChild(element);
  const computed = frame.win.getComputedStyle(element);
  const style = {
    inherited: properties.inherited.map((name) => computed.getPropertyValue(name)),
    other: properties.other.map((name) => computed.getPropertyValue(name)),
  };
  element.remove();
  tagStyles.set(key, style);
  return style;
}

const DATA_CACHE_LIMIT = 400;
const FETCH_TIMEOUT_MS = 4000;
const dataCache = new Map<string, string | null>();
const loading = new Map<string, Promise<void>>();

function remember(key: string, value: string | null) {
  if (dataCache.size >= DATA_CACHE_LIMIT) {
    const oldest = dataCache.keys().next().value;
    if (oldest !== undefined) dataCache.delete(oldest);
  }
  dataCache.set(key, value);
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

async function fetchDataUrl(url: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return response.ok ? await blobToDataUrl(await response.blob()) : null;
  } catch {
    return null;
  }
}

async function downscaledImage(
  image: HTMLImageElement,
  url: string,
  width: number,
  height: number,
): Promise<string | null> {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return fetchDataUrl(url);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.96));
    if (blob) return await blobToDataUrl(blob);
  } catch {}
  return fetchDataUrl(url);
}

type DataLoader = () => Promise<string | null>;

function loadOnce(key: string, load: DataLoader): Promise<void> {
  let pending = loading.get(key);
  if (!pending) {
    pending = load()
      .catch(() => null)
      .then((value) => {
        remember(key, value);
        loading.delete(key);
      });
    loading.set(key, pending);
  }
  return pending;
}

interface FontFaceSource {
  family: string;
  key: string;
  descriptors: string;
  src: string;
  base: string;
}

let fontFaces: FontFaceSource[] = [];
let fontFacesKey = "";
const sheetTexts = new Map<string, Promise<string | null>>();

const unquote = (value: string) => value.trim().replace(/^(["'])(.*)\1$/, "$2");
const familyKey = (value: string) => unquote(value).toLowerCase();
const weightKey = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/\bnormal\b/g, "400")
    .replace(/\bbold\b/g, "700") || "400";
const rangeKey = (value: string) =>
  value
    .toLowerCase()
    .split(",")
    .map((range) =>
      range
        .trim()
        .replace(/^u\+/, "")
        .split("-")
        .map((bound) => bound.replace(/^0+(?=.)/, ""))
        .join("-"),
    )
    .filter(Boolean)
    .join(",") || "0-10ffff";
const faceKey = (family: string, style: string, weight: string, range: string) =>
  `${familyKey(family)}|${style.trim().toLowerCase() || "normal"}|${weightKey(weight)}|${rangeKey(range)}`;

function parseDeclarations(text: string): Map<string, string> {
  const declarations = new Map<string, string>();
  let depth = 0;
  let quote = "";
  let start = 0;
  const take = (end: number) => {
    const declaration = text.slice(start, end);
    const colon = declaration.indexOf(":");
    if (colon > 0) {
      declarations.set(declaration.slice(0, colon).trim().toLowerCase(), declaration.slice(colon + 1).trim());
    }
  };
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quote) {
      if (character === "\\") index++;
      else if (character === quote) quote = "";
    } else if (character === '"' || character === "'") quote = character;
    else if (character === "(") depth++;
    else if (character === ")") depth = Math.max(0, depth - 1);
    else if (character === ";" && depth === 0) {
      take(index);
      start = index + 1;
    }
  }
  take(text.length);
  return declarations;
}

const FONT_DESCRIPTORS = [
  "font-style",
  "font-weight",
  "font-stretch",
  "font-width",
  "unicode-range",
  "font-feature-settings",
  "font-variation-settings",
  "ascent-override",
  "descent-override",
  "line-gap-override",
  "size-adjust",
];

function collectFontFaces(cssText: string, base: string, out: FontFaceSource[]) {
  for (const match of cssText.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
    const declarations = parseDeclarations(match[1] ?? "");
    const family = declarations.get("font-family");
    const src = declarations.get("src");
    if (!family || !src) continue;
    let descriptors = `font-family:"${unquote(family).replace(/["\\]/g, "\\$&")}";`;
    for (const name of FONT_DESCRIPTORS) {
      const value = declarations.get(name);
      if (value) descriptors += `${name}:${value};`;
    }
    out.push({
      family: familyKey(family),
      key: faceKey(
        family,
        declarations.get("font-style") ?? "",
        declarations.get("font-weight") ?? "",
        declarations.get("unicode-range") ?? "",
      ),
      descriptors,
      src,
      base,
    });
  }
}

function styleSheetsKey(sheets: CSSStyleSheet[]): string {
  return `${sheets.length}|${sheets.map((sheet) => sheet.href ?? sheet.ownerNode?.textContent?.length ?? 0).join(",")}`;
}

async function documentFontFaces(): Promise<FontFaceSource[]> {
  const sheets = Array.from(document.styleSheets);
  const key = styleSheetsKey(sheets);
  if (key === fontFacesKey) return fontFaces;
  const faces: FontFaceSource[] = [];
  const pending: Promise<void>[] = [];
  const readSheet = (sheet: CSSStyleSheet, depth: number) => {
    const base = sheet.href ?? document.baseURI;
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      const href = sheet.href;
      if (href) {
        let text = sheetTexts.get(href);
        if (!text) {
          text = fetchText(href);
          sheetTexts.set(href, text);
        }
        pending.push(
          text.then((css) => {
            if (css) collectFontFaces(css, href, faces);
          }),
        );
      }
      return;
    }
    const readRules = (list: CSSRuleList) => {
      for (let index = 0; index < list.length; index++) {
        const rule = list.item(index);
        if (!rule) continue;
        if (rule.constructor.name === "CSSFontFaceRule" || rule.cssText.startsWith("@font-face")) {
          collectFontFaces(rule.cssText, base, faces);
        } else if ("styleSheet" in rule && rule.styleSheet instanceof CSSStyleSheet && depth < 4) {
          readSheet(rule.styleSheet, depth + 1);
        } else if (
          "cssRules" in rule &&
          rule.cssRules instanceof CSSRuleList &&
          !rule.cssText.startsWith("@keyframes")
        ) {
          const nested = rule.cssRules;
          try {
            readRules(nested);
          } catch {}
        }
      }
    };
    readRules(rules);
  };
  for (const sheet of sheets) readSheet(sheet, 0);
  if (document.adoptedStyleSheets) for (const sheet of document.adoptedStyleSheets) readSheet(sheet, 0);
  await Promise.all(pending);
  fontFaces = faces;
  fontFacesKey = key;
  return faces;
}

export function forgetFontFaces(): void {
  fontFacesKey = "";
}

interface FontSource {
  url: string;
  format: string;
}

function pickFontSource(src: string, base: string): FontSource | null {
  let first: FontSource | null = null;
  for (const match of src.matchAll(
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)(?:\s*format\(\s*["']?([\w-]+)["']?\s*\))?/g,
  )) {
    const raw = match[1] ?? match[2] ?? match[3] ?? "";
    let url = raw;
    if (!raw.startsWith("data:")) {
      try {
        url = new URL(raw, base).href;
      } catch {
        continue;
      }
    }
    const format = (match[4] ?? "").toLowerCase();
    if (format === "woff2" || /\.woff2(?:[?#]|$)/i.test(url)) return { url, format: "woff2" };
    first ??= { url, format };
  }
  return first;
}

async function fontFaceCss(families: Set<string>): Promise<string> {
  if (!families.size || !document.fonts) return "";
  const faces = await documentFontFaces();
  if (!faces.length) return "";
  const loaded = new Set<string>();
  document.fonts.forEach((face) => {
    if (face.status === "loaded") loaded.add(faceKey(face.family, face.style, face.weight, face.unicodeRange));
  });
  const used = faces.filter((face) => families.has(face.family) && (loaded.has(face.key) || !/url\(/i.test(face.src)));
  const pending: Promise<void>[] = [];
  const sources = used.map((face) => {
    if (!/url\(/i.test(face.src)) return { face, source: null };
    const source = pickFontSource(face.src, face.base);
    if (source && !source.url.startsWith("data:") && dataCache.get(`u:${source.url}`) === undefined) {
      pending.push(loadOnce(`u:${source.url}`, () => fetchDataUrl(source.url)));
    }
    return { face, source };
  });
  if (pending.length) await Promise.all(pending);
  let css = "";
  for (const { face, source } of sources) {
    if (!source) {
      css += `@font-face{${face.descriptors}src:${face.src};}`;
      continue;
    }
    const url = source.url.startsWith("data:") ? source.url : dataCache.get(`u:${source.url}`);
    if (url)
      css += `@font-face{${face.descriptors}src:url("${url}")${source.format ? ` format("${source.format}")` : ""};}`;
  }
  return css;
}

function isForbiddenCode(code: number): boolean {
  return (
    code <= 0x08 ||
    code === 0x0b ||
    code === 0x0c ||
    (code >= 0x0e && code <= 0x1f) ||
    code === 0xfffe ||
    code === 0xffff
  );
}

function escapeMarkup(value: string, attribute: boolean): string {
  let needed = false;
  for (let index = 0; index < value.length && !needed; index++) {
    const character = value[index];
    needed =
      character === "&" ||
      character === "<" ||
      (attribute ? character === '"' : character === ">") ||
      isForbiddenCode(value.charCodeAt(index));
  }
  if (!needed) return value;
  let escaped = "";
  for (let index = 0; index < value.length; index++) {
    const character = value[index];
    if (isForbiddenCode(value.charCodeAt(index))) continue;
    if (character === "&") escaped += "&amp;";
    else if (character === "<") escaped += "&lt;";
    else if (!attribute && character === ">") escaped += "&gt;";
    else if (attribute && character === '"') escaped += "&quot;";
    else escaped += character;
  }
  return escaped;
}

const escapeText = (value: string) => escapeMarkup(value, false);
const escapeAttribute = (value: string) => escapeMarkup(value, true);

export interface SnapshotOptions {
  width: number;
  height: number;
  scale: number;
  background: string;
  skip?: ((element: Element) => boolean) | undefined;
  force?: ((element: Element) => Record<string, string> | undefined) | undefined;
  into?: HTMLCanvasElement | undefined;
}

export interface Snapshot {
  canvas: HTMLCanvasElement;
  walk: number;
  raster: number;
  nodes: number;
  size: number;
}

interface WalkState {
  options: SnapshotOptions;
  root: Element;
  context: StyleContext;
  out: string[];
  rules: string[];
  classes: number;
  nodes: number;
  missing: Map<string, DataLoader>;
  families: Set<string>;
}

function cachedData(state: WalkState, key: string, load: DataLoader): string | null {
  const value = dataCache.get(key);
  if (value !== undefined) return value;
  if (!state.missing.has(key)) state.missing.set(key, load);
  return null;
}

function inlineUrls(value: string, state: WalkState): string {
  return value.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/g, (whole, double, single, bare) => {
    const raw = String(double ?? single ?? bare ?? "");
    if (!raw || raw.startsWith("data:") || raw.startsWith("#")) return whole;
    let url: string;
    try {
      url = new URL(raw, document.baseURI).href;
    } catch {
      return whole;
    }
    const hash = url.indexOf("#");
    if (hash >= 0 && url.slice(0, hash) === location.href.split("#")[0]) return `url("${url.slice(hash)}")`;
    const data = cachedData(state, `u:${url}`, () => fetchDataUrl(url));
    return data ? `url("${data}")` : "none";
  });
}

function addFamilies(value: string, state: WalkState) {
  for (const family of value.split(",")) state.families.add(familyKey(family));
}

function imageSource(image: HTMLImageElement, state: WalkState): string | null {
  const url = image.currentSrc || image.src;
  if (!url) return null;
  if (url.startsWith("data:")) return url;
  if (!image.complete || !image.naturalWidth) return null;
  const naturalWidth = image.naturalWidth;
  const naturalHeight = image.naturalHeight;
  const shownWidth = Math.max(image.clientWidth, 1) * state.options.scale;
  const shownHeight = Math.max(image.clientHeight, 1) * state.options.scale;
  const ratio = Math.min(1, Math.max(shownWidth / naturalWidth, shownHeight / naturalHeight));
  if (ratio > 0.62 || naturalWidth * naturalHeight < 4e5 || /\.svg(?:[?#]|$)/i.test(url)) {
    return cachedData(state, `u:${url}`, () => fetchDataUrl(url));
  }
  const width = Math.max(1, Math.ceil((naturalWidth * ratio) / 16) * 16);
  const height = Math.max(1, Math.round((width * naturalHeight) / naturalWidth));
  return cachedData(state, `i:${url}|${width}`, () => downscaledImage(image, url, width, height));
}

function canvasSource(canvas: HTMLCanvasElement): string | null {
  try {
    return canvas.width && canvas.height ? canvas.toDataURL() : null;
  } catch {
    return null;
  }
}

function videoSource(video: HTMLVideoElement): string | null {
  try {
    if (!video.videoWidth || video.readyState < 2) return null;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return null;
  }
}

function forcedDeclarations(declarations: Record<string, string> | undefined): string {
  if (!declarations) return "";
  let css = "";
  for (const [name, value] of Object.entries(declarations)) css += `${name}:${value};`;
  return css;
}

function pseudoClass(element: Element, pseudo: string, inheritedValues: string[], state: WalkState): string {
  const computed = getComputedStyle(element, pseudo);
  const content = computed.getPropertyValue("content");
  if (
    !content ||
    content === "none" ||
    content === "normal" ||
    content === "-moz-alt-content" ||
    computed.getPropertyValue("display") === "none"
  ) {
    return "";
  }
  const properties = state.context.properties;
  let css = "";
  let color = "";
  for (const [index, name] of properties.inherited.entries()) {
    const value = computed.getPropertyValue(name);
    if (index === properties.colorIndex) color = value;
    if (value !== inheritedValues[index]) css += `${name}:${value};`;
  }
  const baseline = state.context.plainDiv.other;
  for (const [index, name] of properties.other.entries()) {
    let value = computed.getPropertyValue(name);
    if (value === baseline[index]) continue;
    if (properties.currentColorDefault[index] && value === color) continue;
    if (value.indexOf("url(") >= 0) value = inlineUrls(value, state);
    css += `${name}:${value};`;
  }
  const className = `dw${state.classes++}`;
  state.rules.push(`.${className}${pseudo}{${css}}`);
  return className;
}

function isElementNode(node: Node): node is Element {
  return node.nodeType === 1;
}

function isTextNode(node: Node): node is Text {
  return node.nodeType === 3;
}

interface ElementContent {
  tag: string;
  attributes: string;
  text: string | null;
  opaque: boolean;
}

function htmlContent(element: Element, tag: string, state: WalkState): ElementContent {
  const content: ElementContent = { tag, attributes: "", text: null, opaque: false };
  if (tag === "img" && element instanceof HTMLImageElement) {
    const source = imageSource(element, state);
    if (source) content.attributes += ` src="${escapeAttribute(source)}"`;
  } else if (tag === "canvas" || tag === "video") {
    const source =
      element instanceof HTMLCanvasElement
        ? canvasSource(element)
        : element instanceof HTMLVideoElement
          ? videoSource(element)
          : null;
    content.tag = "img";
    if (source) content.attributes += ` src="${escapeAttribute(source)}"`;
  } else if (tag === "iframe" || tag === "object" || tag === "embed" || tag === "audio") {
    content.tag = "div";
    content.opaque = true;
  } else if (tag === "textarea" && element instanceof HTMLTextAreaElement) {
    content.text = element.value;
  } else if (tag === "input" && element instanceof HTMLInputElement) {
    if (element.type !== "file") content.attributes += ` value="${escapeAttribute(element.value)}"`;
    if (element.checked) content.attributes += ' checked=""';
  } else if (tag === "option" && element instanceof HTMLOptionElement && element.selected) {
    content.attributes += ' selected=""';
  }
  return content;
}

function plainTransform(computed: CSSStyleDeclaration, transform: string): boolean {
  return (
    !transform &&
    computed.getPropertyValue("transform") === "none" &&
    (computed.getPropertyValue("translate") || "none") === "none" &&
    (computed.getPropertyValue("rotate") || "none") === "none" &&
    (computed.getPropertyValue("scale") || "none") === "none" &&
    (computed.getPropertyValue("offset-path") || "none") === "none"
  );
}

function restyledControl(computed: CSSStyleDeclaration, own: TagStyle, isSvg: boolean, properties: StyleProperties) {
  if (isSvg || properties.appearanceIndex < 0 || own.other[properties.appearanceIndex] === "none") return false;
  for (const index of properties.controlBoxIndices) {
    if (computed.getPropertyValue(properties.other[index] ?? "") !== own.other[index]) return true;
  }
  return false;
}

function svgAttributes(element: Element, state: WalkState): string {
  let attributes = "";
  for (const { name, value } of Array.from(element.attributes)) {
    if (
      name === "style" ||
      name === "class" ||
      name === "xmlns" ||
      name.startsWith("on") ||
      name.startsWith("xmlns:") ||
      !SVG_ATTRIBUTE_NAME.test(name)
    ) {
      continue;
    }
    let kept = value;
    if ((name === "href" || name === "xlink:href") && kept && !kept.startsWith("#") && !kept.startsWith("data:")) {
      let url = kept;
      try {
        url = new URL(kept, document.baseURI).href;
      } catch {
        continue;
      }
      const data = cachedData(state, `u:${url}`, () => fetchDataUrl(url));
      if (!data) continue;
      kept = data;
    }
    attributes += ` ${name}="${escapeAttribute(kept)}"`;
  }
  return attributes;
}

function htmlAttributes(element: Element, tag: string): string {
  let attributes = "";
  for (const name of [...GLOBAL_ATTRIBUTES, ...(TAG_ATTRIBUTES.get(tag) ?? [])]) {
    const value = element.getAttribute(name);
    if (value !== null) attributes += ` ${name}="${escapeAttribute(value)}"`;
  }
  return attributes;
}

function childNodesOf(element: Element, isSvg: boolean, tag: string): ArrayLike<Node> {
  const children: ArrayLike<Node> = element.shadowRoot ? element.shadowRoot.childNodes : element.childNodes;
  if (!isSvg && tag === "slot" && element instanceof HTMLSlotElement) {
    const assigned = element.assignedNodes({ flatten: true });
    if (assigned.length) return assigned;
  }
  return children;
}

function walk(
  element: Element,
  parentValues: string[] | null,
  parentNamespace: string | null,
  transform: string,
  state: WalkState,
) {
  if (element !== state.root && state.options.skip?.(element)) return;
  const namespace = element.namespaceURI;
  const isSvg = namespace === SVG_NAMESPACE;
  if (!isSvg && namespace !== XHTML_NAMESPACE) return;
  const localName = element.localName;
  if ((!isSvg && SKIPPED_TAGS.has(localName)) || !TAG_NAME.test(localName)) return;
  const computed = getComputedStyle(element);
  if (computed.getPropertyValue("display") === "none") return;
  state.nodes++;
  const {
    tag,
    attributes: contentAttributes,
    text,
    opaque,
  } = isSvg ? { tag: localName, attributes: "", text: null, opaque: false } : htmlContent(element, localName, state);
  const { properties, plainDiv, frame } = state.context;
  const type =
    !isSvg && (tag === "input" || tag === "button") ? (element.getAttribute("type") ?? "").toLowerCase() : "";
  const own = tagStyle(frame, properties, tag, namespace, type);
  const baseline = isSvg ? own : plainDiv;
  const values: string[] = [];
  let css = "";
  for (const [index, name] of properties.inherited.entries()) {
    const value = computed.getPropertyValue(name);
    values.push(value);
    if (parentValues === null || own.inherited[index] !== baseline.inherited[index] || value !== parentValues[index]) {
      css += `${name}:${value};`;
    }
  }
  const color = values[properties.colorIndex];
  const fontFamily = values[properties.fontFamilyIndex] ?? "";
  if (parentValues === null || fontFamily !== parentValues[properties.fontFamilyIndex]) addFamilies(fontFamily, state);
  const untransformed = plainTransform(computed, transform);
  const restyled = restyledControl(computed, own, isSvg, properties);
  for (const [index, name] of properties.other.entries()) {
    let value = computed.getPropertyValue(name);
    const base = baseline.other[index];
    const unchangedDefault = own.other[index] === base && !(restyled && properties.isControlBox[index]);
    if (index === properties.transformIndex && transform) {
      value = value === "none" ? transform : `${transform} ${value}`;
    } else if (
      unchangedDefault &&
      (value === base ||
        (properties.currentColorDefault[index] && value === color) ||
        (index === properties.transformOriginIndex && untransformed) ||
        (index === properties.perspectiveOriginIndex && computed.getPropertyValue("perspective") === "none"))
    ) {
      continue;
    }
    if (value.indexOf("url(") >= 0) value = inlineUrls(value, state);
    css += `${name}:${value};`;
  }
  css += forcedDeclarations(state.options.force?.(element));
  const before = pseudoClass(element, "::before", values, state);
  const after = pseudoClass(element, "::after", values, state);
  const attributes = contentAttributes + (isSvg ? svgAttributes(element, state) : htmlAttributes(element, tag));
  const classes = before && after ? `${before} ${after}` : before || after;
  const open = `<${tag}${namespace !== parentNamespace ? ` xmlns="${namespace}"` : ""}${classes ? ` class="${classes}"` : ""} style="${escapeAttribute(css)}"${attributes}`;
  if (!isSvg && VOID_TAGS.has(tag)) {
    state.out.push(`${open}/>`);
    return;
  }
  state.out.push(`${open}>`);
  if (text !== null) state.out.push(escapeText(text));
  else if (!opaque) {
    const scrollX = element.scrollLeft;
    const scrollY = element.scrollTop;
    const childTransform = scrollX || scrollY ? `translate(${-scrollX}px,${-scrollY}px)` : "";
    const children = childNodesOf(element, isSvg, tag);
    for (let index = 0; index < children.length; index++) {
      const child = children[index];
      if (!child) continue;
      if (isElementNode(child)) walk(child, values, namespace, childTransform, state);
      else if (isTextNode(child)) state.out.push(escapeText(child.data));
    }
  }
  state.out.push(`</${tag}>`);
}

function walkRoot(root: HTMLElement, options: SnapshotOptions, context: StyleContext): WalkState {
  const state: WalkState = {
    options,
    root,
    context,
    out: [],
    rules: [],
    classes: 0,
    nodes: 0,
    missing: new Map(),
    families: new Set(),
  };
  walk(root, null, XHTML_NAMESPACE, "", state);
  return state;
}

const SVG_URL_ESCAPES = new Map([
  ["%", "%25"],
  ["#", "%23"],
  ["\n", "%0A"],
  ["\r", "%0D"],
  ["\t", "%09"],
]);

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("distortion-waves: the snapshot would not load"));
    image.src = `data:image/svg+xml;charset=utf-8,${svg.replace(/[%#\n\r\t]/g, (character) => SVG_URL_ESCAPES.get(character) ?? character)}`;
  });
}

function isTransparent(color: string): boolean {
  return !color || color === "transparent" || /(?:,|\/)\s*0(?:\.0+)?%?\s*\)$/.test(color);
}

export function backgroundOf(element: Element): string {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const color = getComputedStyle(parent).backgroundColor;
    if (!isTransparent(color)) return color;
  }
  return "#fff";
}

const IS_SAFARI =
  typeof navigator !== "undefined" &&
  /AppleWebKit/.test(navigator.userAgent) &&
  !/Chrome|Chromium|Edg\//.test(navigator.userAgent);
const SUPPORTS_ZOOM =
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("zoom", "2") &&
  !(typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent));

function svgMarkup(
  body: string,
  width: number,
  height: number,
  pixelWidth: number,
  pixelHeight: number,
  scale: number,
) {
  const open = `<svg xmlns="${SVG_NAMESPACE}" xmlns:xlink="http://www.w3.org/1999/xlink"`;
  if (SUPPORTS_ZOOM && scale !== 1) {
    return `${open} width="${pixelWidth}" height="${pixelHeight}" viewBox="0 0 ${pixelWidth} ${pixelHeight}"><foreignObject x="0" y="0" width="${pixelWidth}" height="${pixelHeight}"><div xmlns="${XHTML_NAMESPACE}" style="position:relative;width:${pixelWidth}px;height:${pixelHeight}px;overflow:hidden;"><div style="position:relative;width:${width}px;height:${height}px;overflow:hidden;zoom:${+scale.toFixed(4)};">${body}</div></div></foreignObject></svg>`;
  }
  return `${open} width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="${XHTML_NAMESPACE}" style="position:relative;width:${width}px;height:${height}px;overflow:hidden;">${body}</div></foreignObject></svg>`;
}

export async function snapshot(root: HTMLElement, options: SnapshotOptions): Promise<Snapshot> {
  const context = prepareStyleContext();
  if (!context) throw new Error("distortion-waves: no document to read styles in");
  const walkStart = performance.now();
  let state = walkRoot(root, options, context);
  let walkTime = performance.now() - walkStart;
  if (state.missing.size) {
    await Promise.all(Array.from(state.missing, ([key, load]) => loadOnce(key, load)));
    const secondStart = performance.now();
    state = walkRoot(root, options, context);
    walkTime += performance.now() - secondStart;
  }
  const fonts = await fontFaceCss(state.families);
  const rasterStart = performance.now();
  const width = +options.width.toFixed(3);
  const height = +options.height.toFixed(3);
  const pixelWidth = Math.max(1, Math.round(options.width * options.scale));
  const pixelHeight = Math.max(1, Math.round(options.height * options.scale));
  const hasData = fonts.length > 0 || state.out.some((part) => part.indexOf("data:") >= 0);
  const body = `<style>${escapeText(fonts + state.rules.join(""))}</style>${state.out.join("")}`;
  const svg = svgMarkup(body, width, height, pixelWidth, pixelHeight, options.scale);
  const image = await loadSvgImage(svg);
  try {
    await image.decode();
  } catch {}
  if (IS_SAFARI && hasData) await new Promise((resolve) => setTimeout(resolve, 60));
  const canvas = options.into ?? document.createElement("canvas");
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context2d = canvas.getContext("2d", { alpha: false });
  if (!context2d) throw new Error("distortion-waves: no 2D canvas");
  context2d.setTransform(1, 0, 0, 1, 0, 0);
  context2d.fillStyle = "#fff";
  context2d.fillRect(0, 0, pixelWidth, pixelHeight);
  context2d.fillStyle = options.background;
  context2d.fillRect(0, 0, pixelWidth, pixelHeight);
  context2d.drawImage(image, 0, 0, pixelWidth, pixelHeight);
  return {
    canvas,
    walk: walkTime,
    raster: performance.now() - rasterStart,
    nodes: state.nodes,
    size: svg.length,
  };
}
