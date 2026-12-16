import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "./runtime-values";

export const WIDGET_DESIGN_LIMITS = {
  nodes: 48,
  depth: 7,
  text: 80,
  values: 24,
  valueKey: 24,
  valueText: 80,
  points: 24,
  pictures: 2,
  pictureBytes: 1_000_000,
  pictureKey: 24,
  gradientStops: 4,
  chartLabels: 24,
  chartLabel: 4,
} as const;

export const WIDGET_DESIGN_FAMILIES = ["small", "medium", "large", "extraLarge"] as const;
export type WidgetDesignFamily = (typeof WIDGET_DESIGN_FAMILIES)[number];

export const WIDGET_FAMILY_SIZES: Record<WidgetDesignFamily, { width: number; height: number }> = {
  small: { width: 158, height: 158 },
  medium: { width: 338, height: 158 },
  large: { width: 338, height: 354 },
  extraLarge: { width: 338, height: 550 },
};

export const WIDGET_CONTENT_MARGIN = 16;
export const WIDGET_STACK_SPACING = 8;
export const WIDGET_RING_SIZE = 48;
export const WIDGET_BAR_HEIGHT = 6;
export const WIDGET_LABEL_GAP = 4;
export const WIDGET_CORNER_RADIUS = 22;

export const WIDGET_TEXT_STYLES = {
  largeTitle: { size: 34, line: 41 },
  title: { size: 28, line: 34 },
  title2: { size: 22, line: 28 },
  title3: { size: 20, line: 25 },
  headline: { size: 17, line: 22 },
  body: { size: 17, line: 22 },
  callout: { size: 16, line: 21 },
  subheadline: { size: 15, line: 20 },
  footnote: { size: 13, line: 18 },
  caption: { size: 12, line: 16 },
  caption2: { size: 11, line: 13 },
} as const;
export type WidgetTextStyle = keyof typeof WIDGET_TEXT_STYLES;

function isKeyOf<T extends object>(record: T, value: unknown): value is keyof T & string {
  return isString(value) && Object.hasOwn(record, value);
}

function keyOf<T extends object>(record: T, value: unknown, path: string): keyof T & string {
  if (!isKeyOf(record, value)) fail(path, `must be one of ${Object.keys(record).join(", ")}`);
  return value;
}

export const WIDGET_FONT_WEIGHTS = ["regular", "medium", "semibold", "bold", "heavy"] as const;
export type WidgetFontWeight = (typeof WIDGET_FONT_WEIGHTS)[number];
export const WIDGET_FONT_DESIGNS = ["default", "rounded", "monospaced", "serif"] as const;
export type WidgetFontDesign = (typeof WIDGET_FONT_DESIGNS)[number];

export const WIDGET_SPACINGS = [0, 2, 4, 6, 8, 10, 12, 16, 20, 24] as const;
export const WIDGET_RADII = [0, 4, 6, 8, 10, 12, 16] as const;
export const WIDGET_ICON_SIZES = [12, 14, 16, 20, 24, 28, 32, 40, 48, 64] as const;
export const WIDGET_GRADIENT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

export const WIDGET_ICONS = {
  sun: "sun.max.fill",
  moon: "moon.fill",
  cloud: "cloud.fill",
  "cloud-sun": "cloud.sun.fill",
  "cloud-moon": "cloud.moon.fill",
  "cloud-rain": "cloud.rain.fill",
  "cloud-drizzle": "cloud.drizzle.fill",
  "cloud-snow": "cloud.snow.fill",
  "cloud-lightning": "cloud.bolt.rain.fill",
  "cloud-fog": "cloud.fog.fill",
  snowflake: "snowflake",
  wind: "wind",
  droplet: "drop.fill",
  thermometer: "thermometer.medium",
  umbrella: "umbrella.fill",
  sunrise: "sunrise.fill",
  sunset: "sunset.fill",
  calendar: "calendar",
  clock: "clock.fill",
  timer: "timer",
  alarm: "alarm.fill",
  check: "checkmark",
  "check-circle": "checkmark.circle.fill",
  circle: "circle",
  star: "star.fill",
  heart: "heart.fill",
  flame: "flame.fill",
  zap: "bolt.fill",
  bell: "bell.fill",
  mail: "envelope.fill",
  message: "message.fill",
  flag: "flag.fill",
  "map-pin": "mappin",
  globe: "globe",
  plane: "airplane",
  car: "car.fill",
  home: "house.fill",
  briefcase: "briefcase.fill",
  book: "book.fill",
  music: "music.note",
  coffee: "cup.and.saucer.fill",
  gift: "gift.fill",
  cart: "cart.fill",
  dollar: "dollarsign.circle.fill",
  "credit-card": "creditcard.fill",
  "chart-bar": "chart.bar.fill",
  "chart-line": "chart.line.uptrend.xyaxis",
  "trending-up": "arrow.up.right",
  "trending-down": "arrow.down.right",
  "arrow-up": "arrow.up",
  "arrow-down": "arrow.down",
  activity: "waveform.path.ecg",
  target: "target",
  trophy: "trophy.fill",
  alert: "exclamationmark.triangle.fill",
  info: "info.circle.fill",
  "git-merge": "arrow.triangle.merge",
  "git-pull-request": "arrow.triangle.pull",
  code: "chevron.left.forwardslash.chevron.right",
  server: "server.rack",
  user: "person.fill",
  users: "person.2.fill",
  leaf: "leaf.fill",
  dumbbell: "dumbbell.fill",
  bed: "bed.double.fill",
  sparkles: "sparkles",
  refresh: "arrow.clockwise",
} as const;
export type WidgetIconName = keyof typeof WIDGET_ICONS;

export type WidgetHexColor = string;

export type WidgetColor = WidgetHexColor | { light: WidgetHexColor; dark: WidgetHexColor } | WidgetSemanticColor;
export const WIDGET_SEMANTIC_COLORS = ["primary", "secondary", "tertiary"] as const;
export type WidgetSemanticColor = (typeof WIDGET_SEMANTIC_COLORS)[number];

export interface WidgetGradient {
  gradient: WidgetHexColor[];
  darkGradient?: WidgetHexColor[];
  angle: (typeof WIDGET_GRADIENT_ANGLES)[number];
}

export type WidgetPaint = WidgetColor | WidgetGradient;

export type WidgetBound<T> = T | { value: string };

export interface WidgetStackNode {
  type: "vstack" | "hstack" | "zstack";
  children: WidgetNode[];
  spacing?: number;
  align?: "start" | "center" | "end";
  padding?: number;
  background?: WidgetPaint;
  radius?: number;
  fill?: boolean;
}

export interface WidgetTextNode {
  type: "text";
  text: string;
  style: WidgetTextStyle;
  weight?: WidgetFontWeight;
  design?: WidgetFontDesign;
  color?: WidgetColor;
  lines?: number;
  align?: "start" | "center" | "end";
}

export interface WidgetDateNode {
  type: "date";
  date: WidgetBound<string>;
  display: "time" | "date" | "relative" | "timer";
  style: WidgetTextStyle;
  weight?: WidgetFontWeight;
  color?: WidgetColor;
}

export interface WidgetIconNode {
  type: "icon";
  name: WidgetBound<WidgetIconName>;
  size: number;
  color?: WidgetColor;
  action?: "refresh";
}

export interface WidgetPictureNode {
  type: "picture";
  picture: string;
  fit: "fill" | "fit";
  width?: number;
  height?: number;
  radius?: number;
}

export interface WidgetShapeNode {
  type: "shape";
  shape: "rect" | "capsule" | "circle";
  paint: WidgetPaint;
  width?: number;
  height?: number;
  radius?: number;
}

export interface WidgetChartNode {
  type: "chart";
  kind: "bar" | "line" | "area";
  points: WidgetBound<number[]>;
  labels?: WidgetBound<string[]>;
  color: WidgetColor;
  height: number;
}

export interface WidgetProgressNode {
  type: "progress";
  value: WidgetBound<number>;
  max: number;
  shape: "bar" | "ring";
  color: WidgetColor;
  size?: number;
  label?: string;
}

export interface WidgetSpacerNode {
  type: "spacer";
  size?: number;
}

export type WidgetNode =
  | WidgetStackNode
  | WidgetTextNode
  | WidgetDateNode
  | WidgetIconNode
  | WidgetPictureNode
  | WidgetShapeNode
  | WidgetChartNode
  | WidgetProgressNode
  | WidgetSpacerNode;

export type WidgetBackground = WidgetPaint | { picture: string; dim?: number; tone: "light" | "dark" };

export type WidgetValue = string | number | number[] | string[];

export interface WidgetPictureInfo {
  key: string;
  type: "image/png" | "image/jpeg" | "image/webp";
  bytes: number;
  hash: string;
}

export interface CustomWidgetDesign {
  background: WidgetBackground;
  families: Record<WidgetDesignFamily, WidgetNode>;
  values?: Record<string, WidgetValue>;
  pictures?: WidgetPictureInfo[];
}

export class WidgetDesignError extends Error {
  readonly path: string;

  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = "WidgetDesignError";
    this.path = path;
  }
}

function fail(path: string, message: string): never {
  throw new WidgetDesignError(path, message);
}

const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/u;
const VALUE_KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,23}$/u;
const PICTURE_KEY = /^[a-z][a-z0-9-]{0,23}$/u;
const TEXT_SLOT = /\{([a-zA-Z][a-zA-Z0-9_]{0,23})\}/gu;

export function widgetValueKeyIsValid(key: string): boolean {
  return VALUE_KEY.test(key);
}

function only(value: unknown, names: readonly string[], path: string): DynamicRecord {
  if (!isDynamicRecord(value)) fail(path, "must be an object");
  const extra = Object.keys(value).find((key) => !names.includes(key));
  if (extra) fail(path, `unknown field ${extra}`);
  return value;
}

function oneOf<const T extends string>(value: unknown, values: readonly T[], path: string): T {
  const found = values.find((candidate) => candidate === value);
  if (found === undefined) fail(path, `must be one of ${values.join(", ")}`);
  return found;
}

function fromSet<const T extends number>(value: unknown, values: readonly T[], path: string): T {
  const found = values.find((candidate) => candidate === value);
  if (found === undefined) fail(path, `must be one of ${values.join(", ")}`);
  return found;
}

function bounded(value: unknown, min: number, max: number, path: string): number {
  if (!isNumber(value) || !Number.isFinite(value) || value < min || value > max)
    fail(path, `must be a number from ${min} to ${max}`);
  return value;
}

function text(value: unknown, limit: number, path: string): string {
  if (!isString(value)) fail(path, "must be text");
  const trimmed = value.replace(/\s+/gu, " ").trim();
  if (trimmed.length === 0 || trimmed.length > limit) fail(path, `must have 1 to ${limit} characters`);
  return trimmed;
}

function hex(value: unknown, path: string): string {
  if (!isString(value) || !HEX.test(value)) fail(path, "must be #RRGGBB or #RRGGBBAA");
  return value.toUpperCase();
}

function color(value: unknown, path: string): WidgetColor {
  const semantic = WIDGET_SEMANTIC_COLORS.find((candidate) => candidate === value);
  if (semantic) return semantic;
  if (isString(value)) return hex(value, path);
  const pair = only(value, ["light", "dark"], path);
  return { light: hex(pair.light, `${path}.light`), dark: hex(pair.dark, `${path}.dark`) };
}

function stops(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.length < 2 || value.length > WIDGET_DESIGN_LIMITS.gradientStops)
    fail(path, `must have 2 to ${WIDGET_DESIGN_LIMITS.gradientStops} colors`);
  return value.map((stop, index) => hex(stop, `${path}[${index}]`));
}

function paint(value: unknown, path: string): WidgetPaint {
  if (!isDynamicRecord(value) || !("gradient" in value)) return color(value, path);
  const input = only(value, ["gradient", "darkGradient", "angle"], path);
  const gradient: WidgetGradient = {
    gradient: stops(input.gradient, `${path}.gradient`),
    angle: fromSet(input.angle ?? 180, WIDGET_GRADIENT_ANGLES, `${path}.angle`),
  };
  if (input.darkGradient !== undefined) gradient.darkGradient = stops(input.darkGradient, `${path}.darkGradient`);
  return gradient;
}

function bound<T>(value: unknown, path: string, read: (value: unknown, path: string) => T): WidgetBound<T> {
  if (isDynamicRecord(value) && "value" in value) {
    const input = only(value, ["value"], path);
    if (!isString(input.value) || !VALUE_KEY.test(input.value)) fail(`${path}.value`, "must name a value key");
    return { value: input.value };
  }
  return read(value, path);
}

function numbers(value: unknown, path: string): number[] {
  if (!Array.isArray(value) || value.length < 2 || value.length > WIDGET_DESIGN_LIMITS.points)
    fail(path, `must have 2 to ${WIDGET_DESIGN_LIMITS.points} numbers`);
  return value.map((point, index) => bounded(point, -1e9, 1e9, `${path}[${index}]`));
}

function labels(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.length > WIDGET_DESIGN_LIMITS.chartLabels)
    fail(path, `must have at most ${WIDGET_DESIGN_LIMITS.chartLabels} labels`);
  return value.map((label, index) => text(label, WIDGET_DESIGN_LIMITS.chartLabel, `${path}[${index}]`));
}

function pictureKey(value: unknown, path: string): string {
  if (!isString(value) || !PICTURE_KEY.test(value)) fail(path, "must be a picture key: a-z, 0-9 and -");
  return value;
}

function optional<T>(value: unknown, read: (value: unknown) => T): T | undefined {
  return value === undefined ? undefined : read(value);
}

interface DecodeState {
  nodes: number;
}

function decodeNode(value: unknown, path: string, depth: number, state: DecodeState): WidgetNode {
  state.nodes += 1;
  if (state.nodes > WIDGET_DESIGN_LIMITS.nodes)
    fail(path, `a size can have at most ${WIDGET_DESIGN_LIMITS.nodes} parts`);
  if (depth > WIDGET_DESIGN_LIMITS.depth) fail(path, `parts can nest at most ${WIDGET_DESIGN_LIMITS.depth} levels`);
  if (!isDynamicRecord(value)) fail(path, "must be an object");
  switch (value.type) {
    case "vstack":
    case "hstack":
    case "zstack": {
      const input = only(
        value,
        ["type", "children", "spacing", "align", "padding", "background", "radius", "fill"],
        path,
      );
      if (!Array.isArray(input.children) || input.children.length === 0) fail(`${path}.children`, "must have parts");
      const node: WidgetStackNode = {
        type: value.type,
        children: input.children.map((child, index) =>
          decodeNode(child, `${path}.children[${index}]`, depth + 1, state),
        ),
      };
      const spacing = optional(input.spacing, (raw) => fromSet(raw, WIDGET_SPACINGS, `${path}.spacing`));
      if (spacing !== undefined) node.spacing = spacing;
      const align = optional(input.align, (raw) => oneOf(raw, ["start", "center", "end"] as const, `${path}.align`));
      if (align !== undefined) node.align = align;
      const padding = optional(input.padding, (raw) => fromSet(raw, WIDGET_SPACINGS, `${path}.padding`));
      if (padding !== undefined) node.padding = padding;
      const background = optional(input.background, (raw) => paint(raw, `${path}.background`));
      if (background !== undefined) node.background = background;
      const radius = optional(input.radius, (raw) => fromSet(raw, WIDGET_RADII, `${path}.radius`));
      if (radius !== undefined) node.radius = radius;
      if (input.fill === true) node.fill = true;
      return node;
    }
    case "text": {
      const input = only(value, ["type", "text", "style", "weight", "design", "color", "lines", "align"], path);
      const node: WidgetTextNode = {
        type: "text",
        text: text(input.text, WIDGET_DESIGN_LIMITS.text, `${path}.text`),
        style: keyOf(WIDGET_TEXT_STYLES, input.style, `${path}.style`),
      };
      const weight = optional(input.weight, (raw) => oneOf(raw, WIDGET_FONT_WEIGHTS, `${path}.weight`));
      if (weight !== undefined) node.weight = weight;
      const design = optional(input.design, (raw) => oneOf(raw, WIDGET_FONT_DESIGNS, `${path}.design`));
      if (design !== undefined) node.design = design;
      const textColor = optional(input.color, (raw) => color(raw, `${path}.color`));
      if (textColor !== undefined) node.color = textColor;
      const lines = optional(input.lines, (raw) => fromSet(raw, [1, 2, 3, 4] as const, `${path}.lines`));
      if (lines !== undefined) node.lines = lines;
      const align = optional(input.align, (raw) => oneOf(raw, ["start", "center", "end"] as const, `${path}.align`));
      if (align !== undefined) node.align = align;
      return node;
    }
    case "date": {
      const input = only(value, ["type", "date", "display", "style", "weight", "color"], path);
      const node: WidgetDateNode = {
        type: "date",
        date: bound(input.date, `${path}.date`, (raw, at) => {
          if (!isString(raw) || Number.isNaN(Date.parse(raw))) fail(at, "must be an ISO time");
          return raw;
        }),
        display: oneOf(input.display, ["time", "date", "relative", "timer"] as const, `${path}.display`),
        style: keyOf(WIDGET_TEXT_STYLES, input.style, `${path}.style`),
      };
      const weight = optional(input.weight, (raw) => oneOf(raw, WIDGET_FONT_WEIGHTS, `${path}.weight`));
      if (weight !== undefined) node.weight = weight;
      const dateColor = optional(input.color, (raw) => color(raw, `${path}.color`));
      if (dateColor !== undefined) node.color = dateColor;
      return node;
    }
    case "icon": {
      const input = only(value, ["type", "name", "size", "color", "action"], path);
      const node: WidgetIconNode = {
        type: "icon",
        name: bound(input.name, `${path}.name`, (raw, at) => keyOf(WIDGET_ICONS, raw, at)),
        size: fromSet(input.size, WIDGET_ICON_SIZES, `${path}.size`),
      };
      const iconColor = optional(input.color, (raw) => color(raw, `${path}.color`));
      if (iconColor !== undefined) node.color = iconColor;
      if (input.action !== undefined) node.action = oneOf(input.action, ["refresh"] as const, `${path}.action`);
      return node;
    }
    case "picture": {
      const input = only(value, ["type", "picture", "fit", "width", "height", "radius"], path);
      const node: WidgetPictureNode = {
        type: "picture",
        picture: pictureKey(input.picture, `${path}.picture`),
        fit: oneOf(input.fit ?? "fill", ["fill", "fit"] as const, `${path}.fit`),
      };
      const width = optional(input.width, (raw) => bounded(raw, 8, 715, `${path}.width`));
      if (width !== undefined) node.width = width;
      const height = optional(input.height, (raw) => bounded(raw, 8, 354, `${path}.height`));
      if (height !== undefined) node.height = height;
      const radius = optional(input.radius, (raw) => fromSet(raw, WIDGET_RADII, `${path}.radius`));
      if (radius !== undefined) node.radius = radius;
      return node;
    }
    case "shape": {
      const input = only(value, ["type", "shape", "paint", "width", "height", "radius"], path);
      const node: WidgetShapeNode = {
        type: "shape",
        shape: oneOf(input.shape, ["rect", "capsule", "circle"] as const, `${path}.shape`),
        paint: paint(input.paint, `${path}.paint`),
      };
      const width = optional(input.width, (raw) => bounded(raw, 1, 715, `${path}.width`));
      if (width !== undefined) node.width = width;
      const height = optional(input.height, (raw) => bounded(raw, 1, 354, `${path}.height`));
      if (height !== undefined) node.height = height;
      const radius = optional(input.radius, (raw) => fromSet(raw, WIDGET_RADII, `${path}.radius`));
      if (radius !== undefined) node.radius = radius;
      return node;
    }
    case "chart": {
      const input = only(value, ["type", "kind", "points", "labels", "color", "height"], path);
      const node: WidgetChartNode = {
        type: "chart",
        kind: oneOf(input.kind, ["bar", "line", "area"] as const, `${path}.kind`),
        points: bound(input.points, `${path}.points`, numbers),
        color: color(input.color, `${path}.color`),
        height: bounded(input.height, 16, 200, `${path}.height`),
      };
      const chartLabels = optional(input.labels, (raw) => bound(raw, `${path}.labels`, labels));
      if (chartLabels !== undefined) node.labels = chartLabels;
      return node;
    }
    case "progress": {
      const input = only(value, ["type", "value", "max", "shape", "color", "size", "label"], path);
      const node: WidgetProgressNode = {
        type: "progress",
        value: bound(input.value, `${path}.value`, (raw, at) => bounded(raw, 0, 1e9, at)),
        max: bounded(input.max ?? 1, 0.000001, 1e9, `${path}.max`),
        shape: oneOf(input.shape ?? "bar", ["bar", "ring"] as const, `${path}.shape`),
        color: color(input.color, `${path}.color`),
      };
      const size = optional(input.size, (raw) => fromSet(raw, WIDGET_ICON_SIZES, `${path}.size`));
      if (size !== undefined) node.size = size;
      const label = optional(input.label, (raw) => text(raw, WIDGET_DESIGN_LIMITS.chartLabel * 2, `${path}.label`));
      if (label !== undefined) node.label = label;
      return node;
    }
    case "spacer": {
      const input = only(value, ["type", "size"], path);
      const size = optional(input.size, (raw) => fromSet(raw, WIDGET_SPACINGS, `${path}.size`));
      return size === undefined ? { type: "spacer" } : { type: "spacer", size };
    }
    default:
      return fail(
        `${path}.type`,
        "must be vstack, hstack, zstack, text, date, icon, picture, shape, chart, progress or spacer",
      );
  }
}

function decodeBackground(value: unknown, path: string): WidgetBackground {
  if (isDynamicRecord(value) && "picture" in value) {
    const input = only(value, ["picture", "dim", "tone"], path);
    const background: { picture: string; dim?: number; tone: "light" | "dark" } = {
      picture: pictureKey(input.picture, `${path}.picture`),
      tone: oneOf(input.tone, ["light", "dark"] as const, `${path}.tone`),
    };
    const dim = optional(input.dim, (raw) => bounded(raw, 0, 0.7, `${path}.dim`));
    if (dim !== undefined) background.dim = dim;
    return background;
  }
  return paint(value, path);
}

function decodeValue(value: unknown, path: string): WidgetValue {
  if (isString(value)) {
    if (value.length > WIDGET_DESIGN_LIMITS.valueText)
      fail(path, `must have at most ${WIDGET_DESIGN_LIMITS.valueText} characters`);
    return value;
  }
  if (isNumber(value)) return bounded(value, -1e12, 1e12, path);
  if (Array.isArray(value) && value.every(isNumber)) return numbers(value, path);
  if (Array.isArray(value) && value.every(isString)) return labels(value, path);
  return fail(path, "must be text, a number, a list of numbers or a list of short labels");
}

export function decodeWidgetValues(value: unknown, path = "values"): Record<string, WidgetValue> {
  if (!isDynamicRecord(value)) fail(path, "must be an object");
  const entries = Object.entries(value);
  if (entries.length > WIDGET_DESIGN_LIMITS.values)
    fail(path, `can have at most ${WIDGET_DESIGN_LIMITS.values} values`);
  const values: Record<string, WidgetValue> = {};
  for (const [key, raw] of entries) {
    if (!VALUE_KEY.test(key)) fail(`${path}.${key}`, "a key starts with a letter and has letters, digits and _");
    values[key] = decodeValue(raw, `${path}.${key}`);
  }
  return values;
}

function decodePictureInfo(value: unknown, path: string): WidgetPictureInfo {
  const input = only(value, ["key", "type", "bytes", "hash"], path);
  if (!isString(input.hash) || !/^[0-9a-f]{16,128}$/u.test(input.hash)) fail(`${path}.hash`, "must be a hex hash");
  return {
    key: pictureKey(input.key, `${path}.key`),
    type: oneOf(input.type, ["image/png", "image/jpeg", "image/webp"] as const, `${path}.type`),
    bytes: bounded(input.bytes, 1, WIDGET_DESIGN_LIMITS.pictureBytes, `${path}.bytes`),
    hash: input.hash,
  };
}

export function decodeWidgetFamilies(value: unknown, path = "families"): CustomWidgetDesign["families"] {
  const input = only(value, WIDGET_DESIGN_FAMILIES, path);
  const missing = WIDGET_DESIGN_FAMILIES.filter((family) => input[family] === undefined);
  if (missing.length > 0) fail(path, `must have every size: ${missing.join(", ")} is missing`);
  return {
    small: decodeNode(input.small, `${path}.small`, 1, { nodes: 0 }),
    medium: decodeNode(input.medium, `${path}.medium`, 1, { nodes: 0 }),
    large: decodeNode(input.large, `${path}.large`, 1, { nodes: 0 }),
    extraLarge: decodeNode(input.extraLarge, `${path}.extraLarge`, 1, { nodes: 0 }),
  };
}

export function decodeCustomWidgetDesign(value: unknown, path = "design"): CustomWidgetDesign {
  const input = only(value, ["background", "families", "values", "pictures"], path);
  const design: CustomWidgetDesign = {
    background: decodeBackground(input.background, `${path}.background`),
    families: decodeWidgetFamilies(input.families, `${path}.families`),
  };
  if (input.values !== undefined) design.values = decodeWidgetValues(input.values, `${path}.values`);
  if (input.pictures !== undefined) {
    if (!Array.isArray(input.pictures) || input.pictures.length > WIDGET_DESIGN_LIMITS.pictures)
      fail(`${path}.pictures`, `can have at most ${WIDGET_DESIGN_LIMITS.pictures} pictures`);
    design.pictures = input.pictures.map((picture, index) => decodePictureInfo(picture, `${path}.pictures[${index}]`));
  }
  return design;
}

export function widgetTextSlots(textValue: string): string[] {
  return [...textValue.matchAll(TEXT_SLOT)].map((match) => match[1] ?? "");
}

export function fillWidgetText(textValue: string, values: Readonly<Record<string, WidgetValue>> | undefined): string {
  return textValue.replace(TEXT_SLOT, (whole, key: string) => {
    const found = values?.[key];
    if (found === undefined) return whole;
    return Array.isArray(found) ? found.join(" ") : String(found);
  });
}

function isBinding(value: unknown): value is { value: string } {
  return isDynamicRecord(value) && Object.keys(value).length === 1 && isString(value.value);
}

export function widgetBoundValue<T>(
  bound: WidgetBound<T>,
  values: Readonly<Record<string, WidgetValue>> | undefined,
  accept: (value: WidgetValue) => T | undefined,
): T | undefined {
  if (!isBinding(bound)) return bound;
  const found = values?.[bound.value];
  return found === undefined ? undefined : accept(found);
}

export function resolveWidgetColor(value: WidgetColor, dark: boolean): string | WidgetSemanticColor {
  if (isString(value)) return value;
  return dark ? value.dark : value.light;
}

function channel(value: string, at: number): number {
  return Number.parseInt(value.slice(1 + at, 3 + at), 16) / 255;
}

function channels(value: string): [number, number, number] {
  return [channel(value, 0), channel(value, 2), channel(value, 4)];
}

function linear(value: number): number {
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(value: string): number {
  const [r, g, b] = channels(value);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function widgetContrast(foreground: string, background: string): number {
  const one = luminance(foreground);
  const two = luminance(background);
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

export function mixWidgetColors(values: readonly string[]): string {
  const count = Math.max(values.length, 1);
  const average = (at: number) => values.reduce((sum, value) => sum + channel(value, at), 0) / count;
  return `#${[0, 2, 4]
    .map((at) =>
      Math.round(average(at) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}
