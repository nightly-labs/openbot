import {
  type CustomWidgetDesign,
  decodeWidgetValues,
  fillWidgetText,
  mixWidgetColors,
  WIDGET_BAR_HEIGHT,
  WIDGET_CONTENT_MARGIN,
  WIDGET_DESIGN_FAMILIES,
  WIDGET_FAMILY_SIZES,
  WIDGET_ICONS,
  WIDGET_LABEL_GAP,
  WIDGET_RING_SIZE,
  WIDGET_STACK_SPACING,
  WIDGET_TEXT_STYLES,
  type WidgetBackground,
  type WidgetColor,
  WidgetDesignError,
  type WidgetDesignFamily,
  type WidgetFontDesign,
  type WidgetFontWeight,
  type WidgetNode,
  type WidgetPaint,
  type WidgetSemanticColor,
  type WidgetTextStyle,
  type WidgetValue,
  widgetContrast,
  widgetTextSlots,
} from "@openbot/contracts/custom-widget-design";

export interface WidgetDesignProblem {
  path: string;
  message: string;
}

export type WidgetAppearance = "light" | "dark";

export const WIDGET_APPEARANCES: readonly WidgetAppearance[] = ["light", "dark"];

export const WIDGET_CONTRAST = { text: 4.5, largeText: 3, graphic: 3 } as const;

export const WIDGET_FIT_TOLERANCE = 4;

export const WIDGET_PICTURE_TONES = { dark: "#595959", light: "#C8C8C8" } as const;

export const WIDGET_SEMANTIC_SHADES: Record<WidgetAppearance, Record<WidgetSemanticColor, string>> = {
  light: { primary: "#000000", secondary: "#3C3C4399", tertiary: "#3C3C434D" },
  dark: { primary: "#FFFFFF", secondary: "#EBEBF599", tertiary: "#EBEBF54D" },
};

export const WIDGET_SYSTEM_BACKGROUND: Record<WidgetAppearance, string> = { light: "#FFFFFF", dark: "#1C1C1E" };

const LARGE_TEXT_SIZE = WIDGET_TEXT_STYLES.title3.size;

function channel(value: string, at: number): number {
  return Number.parseInt(value.slice(1 + at, 3 + at), 16);
}

function alphaOf(value: string): number {
  return value.length === 9 ? channel(value, 6) / 255 : 1;
}

function hexOf(red: number, green: number, blue: number): string {
  return `#${[red, green, blue]
    .map((part) =>
      Math.round(Math.min(255, Math.max(0, part)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

export function compositeWidgetColor(foreground: string, background: string): string {
  const alpha = alphaOf(foreground);
  const mix = (at: number) => channel(foreground, at) * alpha + channel(background, at) * (1 - alpha);
  return hexOf(mix(0), mix(2), mix(4));
}

export function dimWidgetColor(value: string, dim: number): string {
  return hexOf(channel(value, 0) * (1 - dim), channel(value, 2) * (1 - dim), channel(value, 4) * (1 - dim));
}

export function widgetColorShade(value: WidgetColor, appearance: WidgetAppearance): string {
  if (typeof value === "string")
    return value.startsWith("#") ? value : WIDGET_SEMANTIC_SHADES[appearance][semantic(value)];
  return appearance === "dark" ? value.dark : value.light;
}

function semantic(value: string): WidgetSemanticColor {
  return value === "secondary" ? "secondary" : value === "tertiary" ? "tertiary" : "primary";
}

export function widgetGradientStops(paint: WidgetPaint, appearance: WidgetAppearance): string[] | null {
  if (typeof paint === "string" || !("gradient" in paint)) return null;
  return appearance === "dark" ? (paint.darkGradient ?? paint.gradient) : paint.gradient;
}

function paintShade(paint: WidgetPaint, appearance: WidgetAppearance, below: string): string {
  const stops = widgetGradientStops(paint, appearance);
  if (stops) return mixWidgetColors(stops.map((stop) => compositeWidgetColor(stop, below)));
  if (typeof paint !== "string" && "gradient" in paint) return below;
  return compositeWidgetColor(widgetColorShade(paint, appearance), below);
}

export function widgetBackgroundShade(background: WidgetBackground, appearance: WidgetAppearance): string {
  if (typeof background !== "string" && "picture" in background)
    return dimWidgetColor(WIDGET_PICTURE_TONES[background.tone], background.dim ?? 0);
  return paintShade(background, appearance, WIDGET_SYSTEM_BACKGROUND[appearance]);
}

export function widgetPictureKeys(design: CustomWidgetDesign): Set<string> {
  const keys = new Set<string>();
  if (typeof design.background !== "string" && "picture" in design.background) keys.add(design.background.picture);
  const visit = (node: WidgetNode) => {
    if (node.type === "picture") keys.add(node.picture);
    if ("children" in node) for (const child of node.children) visit(child);
  };
  for (const family of WIDGET_DESIGN_FAMILIES) visit(design.families[family]);
  return keys;
}

function isBinding(value: unknown): value is { value: string } {
  return typeof value === "object" && value !== null && !Array.isArray(value) && "value" in value;
}

type ValueKind = "text" | "number" | "numbers" | "labels" | "time" | "icon";

const KIND_TEXT: Record<ValueKind, string> = {
  text: "text or a number",
  number: "a number",
  numbers: "a list of numbers",
  labels: "a list of short labels",
  time: "an ISO time",
  icon: `an icon name (${Object.keys(WIDGET_ICONS).slice(0, 6).join(", ")}, ...)`,
};

function valueFits(kind: ValueKind, value: WidgetValue): boolean {
  switch (kind) {
    case "text":
      return typeof value === "string" || typeof value === "number";
    case "number":
      return typeof value === "number" && value >= 0;
    case "numbers":
      return Array.isArray(value) && value.length >= 2 && value.every((entry) => typeof entry === "number");
    case "labels":
      return Array.isArray(value) && value.every((entry) => typeof entry === "string");
    case "time":
      return typeof value === "string" && !Number.isNaN(Date.parse(value));
    case "icon":
      return typeof value === "string" && Object.hasOwn(WIDGET_ICONS, value);
  }
}

function checkSlot(
  key: string,
  kind: ValueKind,
  path: string,
  values: Readonly<Record<string, WidgetValue>>,
  problems: WidgetDesignProblem[],
) {
  const value = values[key];
  if (value === undefined) {
    problems.push({ path, message: `uses the value ${key}, but values has no ${key}. Add it to values.` });
    return;
  }
  if (!valueFits(kind, value)) problems.push({ path, message: `values.${key} must be ${KIND_TEXT[kind]}.` });
}

function checkBound(
  bound: unknown,
  kind: ValueKind,
  path: string,
  values: Readonly<Record<string, WidgetValue>>,
  problems: WidgetDesignProblem[],
) {
  if (isBinding(bound)) checkSlot(bound.value, kind, `${path}.value`, values, problems);
}

function checkValues(node: WidgetNode, path: string, design: CustomWidgetDesign, problems: WidgetDesignProblem[]) {
  const values = design.values ?? {};
  switch (node.type) {
    case "text":
      for (const key of widgetTextSlots(node.text)) checkSlot(key, "text", `${path}.text`, values, problems);
      return;
    case "date":
      return checkBound(node.date, "time", `${path}.date`, values, problems);
    case "icon":
      return checkBound(node.name, "icon", `${path}.name`, values, problems);
    case "chart":
      checkBound(node.points, "numbers", `${path}.points`, values, problems);
      if (node.labels !== undefined) checkBound(node.labels, "labels", `${path}.labels`, values, problems);
      return;
    case "progress":
      checkBound(node.value, "number", `${path}.value`, values, problems);
      if (node.label !== undefined)
        for (const key of widgetTextSlots(node.label)) checkSlot(key, "text", `${path}.label`, values, problems);
      return;
    case "vstack":
    case "hstack":
    case "zstack":
      node.children.forEach((child, index) => {
        checkValues(child, `${path}.children[${index}]`, design, problems);
      });
      return;
    default:
      return;
  }
}

type Backdrop = { kind: "color"; shade: Record<WidgetAppearance, string> } | { kind: "picture" };

function contrastNeed(style: WidgetTextStyle) {
  return WIDGET_TEXT_STYLES[style].size >= LARGE_TEXT_SIZE ? WIDGET_CONTRAST.largeText : WIDGET_CONTRAST.text;
}

function checkContrast(
  color: WidgetColor,
  backdrop: Backdrop,
  need: number,
  path: string,
  part: string,
  problems: WidgetDesignProblem[],
) {
  if (backdrop.kind === "picture") {
    problems.push({
      path,
      message: `${part} is over a picture part, so OpenBot cannot check that it stays legible. Put it in a stack with a background color, or make the picture the widget background with tone and dim.`,
    });
    return;
  }
  for (const appearance of WIDGET_APPEARANCES) {
    const background = backdrop.shade[appearance];
    const foreground = compositeWidgetColor(widgetColorShade(color, appearance), background);
    const ratio = widgetContrast(foreground, background);
    if (ratio + 1e-9 < need) {
      problems.push({
        path,
        message: `${part} has contrast ${ratio.toFixed(2)}:1 on its ${appearance} background ${background}; it needs ${need}:1. ${
          typeof color === "string" && !color.startsWith("#")
            ? `${color} is ${WIDGET_SEMANTIC_SHADES[appearance][semantic(color)]} in ${appearance} mode; on a fixed background or a picture use a fixed color. `
            : ""
        }Use a lighter or darker color, a darker dim, or a stack background behind it.`,
      });
      return;
    }
  }
}

function stackBackdrop(paint: WidgetPaint | undefined, below: Backdrop): Backdrop {
  if (paint === undefined) return below;
  if (below.kind === "picture") {
    const stops = widgetGradientStops(paint, "light");
    const opaque = stops
      ? stops.every((stop) => alphaOf(stop) === 1)
      : typeof paint === "string" || !("gradient" in paint)
        ? WIDGET_APPEARANCES.every((appearance) => alphaOf(widgetColorShade(paint, appearance)) === 1)
        : false;
    if (!opaque) return below;
    return {
      kind: "color",
      shade: { light: paintShade(paint, "light", "#000000"), dark: paintShade(paint, "dark", "#000000") },
    };
  }
  return {
    kind: "color",
    shade: { light: paintShade(paint, "light", below.shade.light), dark: paintShade(paint, "dark", below.shade.dark) },
  };
}

function checkNodeContrast(node: WidgetNode, path: string, backdrop: Backdrop, problems: WidgetDesignProblem[]) {
  switch (node.type) {
    case "text":
      return checkContrast(node.color ?? "primary", backdrop, contrastNeed(node.style), path, "The text", problems);
    case "date":
      return checkContrast(node.color ?? "primary", backdrop, contrastNeed(node.style), path, "The date", problems);
    case "icon":
      return checkContrast(node.color ?? "primary", backdrop, WIDGET_CONTRAST.graphic, path, "The icon", problems);
    case "chart":
      checkContrast(node.color, backdrop, WIDGET_CONTRAST.graphic, path, "The chart", problems);
      if (node.labels !== undefined)
        checkContrast(node.color, backdrop, WIDGET_CONTRAST.text, `${path}.labels`, "The chart labels", problems);
      return;
    case "progress":
      checkContrast(node.color, backdrop, WIDGET_CONTRAST.graphic, path, "The progress", problems);
      if (node.label !== undefined)
        checkContrast(node.color, backdrop, WIDGET_CONTRAST.text, `${path}.label`, "The progress label", problems);
      return;
    case "vstack":
    case "hstack":
    case "zstack": {
      const inside = stackBackdrop(node.background, backdrop);
      let layer = inside;
      node.children.forEach((child, index) => {
        const childPath = `${path}.children[${index}]`;
        checkNodeContrast(child, childPath, layer, problems);
        if (node.type !== "zstack") return;
        if (child.type === "shape") layer = stackBackdrop(child.paint, layer);
        if (child.type === "picture") layer = { kind: "picture" };
      });
      return;
    }
    default:
      return;
  }
}

function rootBackdrop(background: WidgetBackground): Backdrop {
  return {
    kind: "color",
    shade: { light: widgetBackgroundShade(background, "light"), dark: widgetBackgroundShade(background, "dark") },
  };
}

const WEIGHT_WIDTH: Record<WidgetFontWeight, number> = {
  regular: 0.52,
  medium: 0.54,
  semibold: 0.56,
  bold: 0.58,
  heavy: 0.6,
};

function characterWidth(character: string, size: number, weight: WidgetFontWeight, design: WidgetFontDesign): number {
  const code = character.codePointAt(0) ?? 0;
  if (code >= 0x2e80) return size;
  if (design === "monospaced") return size * 0.6;
  if (character === " ") return size * 0.28;
  return size * WEIGHT_WIDTH[weight];
}

export function estimateWidgetTextWidth(
  text: string,
  style: WidgetTextStyle,
  weight: WidgetFontWeight = "regular",
  design: WidgetFontDesign = "default",
): number {
  const size = WIDGET_TEXT_STYLES[style].size;
  let width = 0;
  for (const character of text) width += characterWidth(character, size, weight, design);
  return width;
}

interface FitContext {
  values: Readonly<Record<string, WidgetValue>>;
  problems: WidgetDesignProblem[];
}

function fixedWidth(node: WidgetNode): number | null {
  switch (node.type) {
    case "icon":
      return node.size;
    case "picture":
      return node.width ?? null;
    case "shape":
      return node.width ?? (node.shape === "circle" ? (node.height ?? null) : null);
    case "progress":
      return node.shape === "ring" ? (node.size ?? WIDGET_RING_SIZE) : null;
    case "spacer":
      return node.size ?? 0;
    default:
      return null;
  }
}

function textHeight(
  text: string,
  node: { style: WidgetTextStyle; weight?: WidgetFontWeight; design?: WidgetFontDesign; lines?: number },
  width: number,
  values: FitContext["values"],
): number {
  const line = WIDGET_TEXT_STYLES[node.style].line;
  const filled = fillWidgetText(text, values);
  const needed = Math.max(
    1,
    Math.ceil(estimateWidgetTextWidth(filled, node.style, node.weight, node.design) / Math.max(width, 1)),
  );
  return line * Math.min(needed, node.lines ?? needed);
}

function minHeight(node: WidgetNode, width: number, path: string, fit: FitContext): number {
  switch (node.type) {
    case "text":
      return textHeight(node.text, node, width, fit.values);
    case "date":
      return WIDGET_TEXT_STYLES[node.style].line;
    case "icon":
      return node.size;
    case "picture":
      return node.height ?? 0;
    case "shape":
      return node.height ?? (node.shape === "circle" ? (node.width ?? 0) : 0);
    case "chart":
      return node.height + (node.labels === undefined ? 0 : WIDGET_TEXT_STYLES.caption2.line + WIDGET_LABEL_GAP);
    case "progress":
      if (node.shape === "ring") return node.size ?? WIDGET_RING_SIZE;
      return WIDGET_BAR_HEIGHT + (node.label === undefined ? 0 : WIDGET_TEXT_STYLES.caption.line + WIDGET_LABEL_GAP);
    case "spacer":
      return node.size ?? 0;
    case "vstack":
    case "hstack":
    case "zstack":
      return stackHeight(node, width, path, fit);
  }
}

function stackHeight(
  node: Extract<WidgetNode, { children: WidgetNode[] }>,
  width: number,
  path: string,
  fit: FitContext,
): number {
  const padding = node.padding ?? 0;
  const inner = width - 2 * padding;
  const spacing = node.spacing ?? WIDGET_STACK_SPACING;
  const childPath = (index: number) => `${path}.children[${index}]`;
  if (node.type === "vstack") {
    for (const [index, child] of node.children.entries()) {
      const childWidth = fixedWidth(child);
      if (childWidth !== null && child.type !== "spacer" && childWidth > inner + WIDGET_FIT_TOLERANCE)
        fit.problems.push({
          path: childPath(index),
          message: `is ${childWidth} pt wide, but only ${Math.floor(inner)} pt fit here. Make it smaller.`,
        });
    }
    const heights = node.children.map((child, index) => minHeight(child, inner, childPath(index), fit));
    return heights.reduce((sum, height) => sum + height, 0) + spacing * (node.children.length - 1) + 2 * padding;
  }
  if (node.type === "zstack")
    return (
      Math.max(...node.children.map((child, index) => minHeight(child, inner, childPath(index), fit))) + 2 * padding
    );
  const widths = node.children.map((child) => (child.type === "spacer" ? (child.size ?? 0) : fixedWidth(child)));
  const fixed = widths.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const available = inner - spacing * (node.children.length - 1);
  if (fixed > available + WIDGET_FIT_TOLERANCE)
    fit.problems.push({
      path,
      message: `its parts need ${Math.ceil(fixed)} pt of width with spacing, but only ${Math.floor(available)} pt fit. Remove a part or make parts smaller.`,
    });
  const flexible = widths.filter((value) => value === null).length;
  const share = flexible === 0 ? 0 : Math.max(available - fixed, 1) / flexible;
  const heights = node.children.map((child, index) => minHeight(child, widths[index] ?? share, childPath(index), fit));
  return Math.max(...heights) + 2 * padding;
}

function checkFit(
  family: WidgetDesignFamily,
  node: WidgetNode,
  values: FitContext["values"],
  problems: WidgetDesignProblem[],
) {
  const size = WIDGET_FAMILY_SIZES[family];
  const width = size.width - 2 * WIDGET_CONTENT_MARGIN;
  const height = size.height - 2 * WIDGET_CONTENT_MARGIN;
  const path = `design.families.${family}`;
  const fit: FitContext = { values, problems };
  const rootWidth = fixedWidth(node);
  if (rootWidth !== null && rootWidth > width + WIDGET_FIT_TOLERANCE)
    problems.push({
      path,
      message: `is ${rootWidth} pt wide, but the ${family} widget has ${width} pt inside its margins.`,
    });
  const needed = minHeight(node, width, path, fit);
  if (needed > height + WIDGET_FIT_TOLERANCE)
    problems.push({
      path,
      message: `needs about ${Math.ceil(needed)} pt of height, but the ${family} widget has ${height} pt inside its margins (${size.width}x${size.height} pt minus 16 pt on each side). Remove parts, use smaller text styles or fewer lines, or less spacing.`,
    });
}

export function checkCustomWidgetDesign(design: CustomWidgetDesign): WidgetDesignProblem[] {
  const problems: WidgetDesignProblem[] = [];
  const pictureKeys = new Set((design.pictures ?? []).map((picture) => picture.key));
  for (const key of widgetPictureKeys(design))
    if (!pictureKeys.has(key))
      problems.push({
        path: "pictures",
        message: `the design uses the picture ${key}, but pictures has no ${key}. Give pictures.${key} as the path of a PNG, JPEG or WebP file.`,
      });
  const backdrop = rootBackdrop(design.background);
  for (const family of WIDGET_DESIGN_FAMILIES) {
    const node = design.families[family];
    const path = `design.families.${family}`;
    checkValues(node, path, design, problems);
    checkNodeContrast(node, path, backdrop, problems);
    checkFit(family, node, design.values ?? {}, problems);
  }
  return problems;
}

export type CustomWidgetValuesChange =
  | { status: "ok"; design: CustomWidgetDesign; values: Record<string, WidgetValue> }
  | { status: "invalid"; summary: string; problems: WidgetDesignProblem[] };

export function changeCustomWidgetValues(design: CustomWidgetDesign, raw: unknown): CustomWidgetValuesChange {
  let values: Record<string, WidgetValue>;
  try {
    values = decodeWidgetValues({ ...design.values, ...decodeWidgetValues(raw) });
  } catch (error) {
    if (!(error instanceof WidgetDesignError)) throw error;
    return {
      status: "invalid",
      summary: "The values are not valid.",
      problems: [{ path: error.path, message: error.message.slice(error.path.length + 2) }],
    };
  }
  const next: CustomWidgetDesign = { ...design, values };
  const problems = checkCustomWidgetDesign(next);
  return problems.length > 0
    ? { status: "invalid", summary: "OpenBot refused the values because the design does not fit them.", problems }
    : { status: "ok", design: next, values };
}

export function customWidgetRefreshIcons(design: CustomWidgetDesign): boolean {
  const visit = (node: WidgetNode): boolean =>
    node.type === "icon"
      ? node.action === "refresh"
      : "children" in node && node.children.some((child) => visit(child));
  return WIDGET_DESIGN_FAMILIES.some((family) => visit(design.families[family]));
}
