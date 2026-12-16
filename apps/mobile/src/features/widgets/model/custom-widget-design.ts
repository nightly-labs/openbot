import {
  type CustomWidgetDesign,
  fillWidgetText,
  WIDGET_BAR_HEIGHT,
  WIDGET_CONTENT_MARGIN,
  WIDGET_FAMILY_SIZES,
  WIDGET_ICONS,
  WIDGET_LABEL_GAP,
  WIDGET_RING_SIZE,
  WIDGET_STACK_SPACING,
  WIDGET_TEXT_STYLES,
  type WidgetBackground,
  type WidgetColor,
  type WidgetDesignFamily,
  type WidgetFontDesign,
  type WidgetFontWeight,
  type WidgetIconName,
  type WidgetNode,
  type WidgetPaint,
  type WidgetTextStyle,
  type WidgetValue,
  widgetBoundValue,
  widgetTextSlots,
} from "@openbot/contracts/custom-widget-design";
import type { MobileText } from "@/shared/lib/text";
import { type CustomWidgetArtSpec, customWidgetArtName } from "./custom-widget-art-spec";

export type DesignLevel = "primary" | "secondary" | "tertiary" | "quaternary";
export type DesignAlign = "start" | "center" | "end";
export type DesignAxis = "v" | "h" | "z";

export interface DesignPoint {
  x: number;
  y: number;
}

export interface DesignPaint {
  light: string[];
  dark: string[];
  from: DesignPoint;
  to: DesignPoint;
  level: DesignLevel;
}

export interface DesignKeyed<T> {
  key: string;
  value: T;
}

export interface DesignArt {
  light: string;
  dark: string;
}

interface DesignBox {
  key: string;
  w: number;
  h: number;
  flexH: boolean;
  flexV: boolean;
}

export interface DesignStack extends DesignBox {
  type: "stack";
  axis: DesignAxis;
  align: DesignAlign;
  spacing: number;
  padding: number;
  radius: number;
  fill: boolean;
  background: DesignPaint | null;
  art: DesignArt | null;
  pinned: boolean;
  children: DesignNode[];
}

export interface DesignText extends DesignBox {
  type: "text";
  text: string;
  style: WidgetTextStyle;
  size: number;
  line: number;
  weight: WidgetFontWeight;
  design: WidgetFontDesign;
  color: DesignPaint;
  lines: number;
  align: DesignAlign | null;
  hidden: boolean;
}

export interface DesignDate extends DesignBox {
  type: "date";
  at: number;
  display: "time" | "date" | "relative" | "timer";
  text: string;
  still: string;
  style: WidgetTextStyle;
  size: number;
  line: number;
  weight: WidgetFontWeight;
  color: DesignPaint;
}

export interface DesignIcon extends DesignBox {
  type: "icon";
  name: WidgetIconName;
  symbol: (typeof WIDGET_ICONS)[WidgetIconName];
  size: number;
  color: DesignPaint;
  art: DesignArt | null;
  url: string;
}

export interface DesignPicture extends DesignBox {
  type: "picture";
  file: string;
  fit: "fill" | "fit";
  width: number | null;
  height: number | null;
  radius: number;
  placeholder: DesignPaint;
}

export interface DesignShape extends DesignBox {
  type: "shape";
  shape: "rect" | "capsule" | "circle";
  paint: DesignPaint;
  width: number | null;
  height: number | null;
  radius: number;
  art: DesignArt | null;
}

export interface DesignChart extends DesignBox {
  type: "chart";
  kind: "bar" | "line" | "area";
  values: number[];
  shares: number[];
  bars: DesignKeyed<number>[];
  labels: DesignKeyed<string>[];
  color: DesignPaint;
  height: number;
  summary: string;
  art: DesignArt | null;
}

export interface DesignProgress extends DesignBox {
  type: "progress";
  shape: "bar" | "ring";
  share: number;
  color: DesignPaint;
  track: DesignPaint;
  size: number;
  label: string;
  summary: string;
  art: DesignArt | null;
}

export interface DesignSpacer extends DesignBox {
  type: "spacer";
  size: number;
  axis: DesignAxis;
}

export type DesignNode =
  | DesignStack
  | DesignText
  | DesignDate
  | DesignIcon
  | DesignPicture
  | DesignShape
  | DesignChart
  | DesignProgress
  | DesignSpacer;

export interface DesignFamilyProps {
  root: DesignStack;
  art: DesignArt | null;
  refreshes: boolean;
}

export interface CustomWidgetDesignProps {
  background: DesignPaint;
  picture: string;
  dim: number;
  families: Record<WidgetDesignFamily, DesignFamilyProps>;
}

export type DesignArtKind = CustomWidgetArtSpec["kind"];

export interface DesignArtPlan {
  scale: number;
  kinds: ReadonlySet<DesignArtKind>;
  barArt: boolean;
  exists: (name: string) => boolean;
  requests: Map<string, CustomWidgetArtSpec>;
  used: Set<string>;
}

export interface DesignResolveInput {
  design: CustomWidgetDesign;
  text: MobileText;
  now: number;
  picture: (key: string) => string;
  art: DesignArtPlan | null;
  refreshUrl?: string;
}

export const DESIGN_BAR_FILL = 0.64;
export const DESIGN_BAR_RADIUS = 1.5;
export const DESIGN_LINE_WIDTH = 2;
export const DESIGN_AREA_OPACITY = 0.3;
export const DESIGN_CHART_INSET = 1;
export const DESIGN_CHART_LABEL_HEIGHT = WIDGET_TEXT_STYLES.caption2.line;
export const DESIGN_ICON_STROKE = 1.65;
export const DESIGN_TRACK_OPACITY = 0.2;

export function designRingStroke(size: number) {
  return Math.max(3, size / 8);
}

export function designChartY(share: number, height: number, inset: number) {
  return height - share * (height - inset * 2) - inset;
}

export function designChartPoints(shares: readonly number[], width: number, height: number, inset: number) {
  const step = shares.length > 1 ? width / (shares.length - 1) : 0;
  return shares.map((share, index) => ({ x: index * step, y: designChartY(share, height, inset) }));
}

export function designBarRects(shares: readonly number[], width: number, height: number, inset: number) {
  const slot = width / Math.max(1, shares.length);
  return shares.map((share, index) => {
    const top = designChartY(share, height, inset);
    return {
      x: index * slot + (slot * (1 - DESIGN_BAR_FILL)) / 2,
      y: top,
      width: slot * DESIGN_BAR_FILL,
      height: Math.max(height - top, inset),
    };
  });
}

const SEMANTIC_SHADES: Record<"light" | "dark", Record<"primary" | "secondary" | "tertiary", string>> = {
  light: { primary: "#000000", secondary: "#3C3C4399", tertiary: "#3C3C434D" },
  dark: { primary: "#FFFFFF", secondary: "#EBEBF599", tertiary: "#EBEBF54D" },
};
const SYSTEM_BACKGROUND: Record<"light" | "dark", string> = { light: "#FFFFFF", dark: "#1C1C1E" };
const PICTURE_TONES: Record<"light" | "dark", string> = { light: "#C8C8C8", dark: "#595959" };
const PLACEHOLDER = "#8E8E9355";
const FALLBACK_INK = "#000000";

type WidgetPictureBackground = Extract<WidgetBackground, { picture: string }>;

interface Ground {
  light: string;
  dark: string;
}

type Values = Readonly<Record<string, WidgetValue>> | undefined;

interface Context {
  values: Values;
  text: MobileText;
  now: number;
  picture: (key: string) => string;
  refreshUrl: string;
}

function channels(hex: string): [number, number, number, number] {
  const digits = hex.replace("#", "");
  const read = (at: number) => Number.parseInt(digits.slice(at, at + 2), 16);
  const alpha = digits.length >= 8 ? read(6) / 255 : 1;
  return [read(0), read(2), read(4), alpha];
}

function hexOf(red: number, green: number, blue: number): string {
  return `#${[red, green, blue]
    .map((value) =>
      Math.round(Math.min(255, Math.max(0, value)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase()}`;
}

export function mixDesignColors(color: string, base: string, share: number): string {
  const [r1, g1, b1] = channels(color);
  const [r2, g2, b2] = channels(base);
  return hexOf(r1 * share + r2 * (1 - share), g1 * share + g2 * (1 - share), b1 * share + b2 * (1 - share));
}

function opaque(color: string, ground: string): string {
  const alpha = channels(color)[3];
  return alpha >= 1 ? color.slice(0, 7).toUpperCase() : mixDesignColors(color, ground, alpha);
}

function average(colors: readonly string[]): string {
  const sums = [0, 0, 0];
  for (const color of colors) {
    const [r, g, b] = channels(color);
    sums[0] = (sums[0] ?? 0) + r;
    sums[1] = (sums[1] ?? 0) + g;
    sums[2] = (sums[2] ?? 0) + b;
  }
  const count = Math.max(1, colors.length);
  return hexOf((sums[0] ?? 0) / count, (sums[1] ?? 0) / count, (sums[2] ?? 0) / count);
}

const STRAIGHT: { from: DesignPoint; to: DesignPoint } = { from: { x: 0.5, y: 0 }, to: { x: 0.5, y: 1 } };

function direction(angle: number): { from: DesignPoint; to: DesignPoint } {
  const radians = (angle * Math.PI) / 180;
  const dx = Math.round(Math.sin(radians) * 1000) / 1000;
  const dy = Math.round(-Math.cos(radians) * 1000) / 1000;
  const longest = Math.max(Math.abs(dx), Math.abs(dy), 0.001);
  const x = dx / longest / 2;
  const y = dy / longest / 2;
  return { from: { x: 0.5 - x, y: 0.5 - y }, to: { x: 0.5 + x, y: 0.5 + y } };
}

function solid(light: string, dark: string, level: DesignLevel): DesignPaint {
  return { light: [light], dark: [dark], ...STRAIGHT, level };
}

function isSemantic(value: WidgetColor): value is "primary" | "secondary" | "tertiary" {
  return value === "primary" || value === "secondary" || value === "tertiary";
}

function colorPaint(value: WidgetColor, ground: Ground, role: "fore" | "back"): DesignPaint {
  if (isSemantic(value))
    return solid(
      opaque(SEMANTIC_SHADES.light[value], ground.light),
      opaque(SEMANTIC_SHADES.dark[value], ground.dark),
      role === "back" ? "quaternary" : value,
    );
  const level: DesignLevel = role === "back" ? "quaternary" : "primary";
  if (typeof value === "string") return solid(opaque(value, ground.light), opaque(value, ground.dark), level);
  return solid(opaque(value.light, ground.light), opaque(value.dark, ground.dark), level);
}

function paintOf(value: WidgetPaint, ground: Ground, role: "fore" | "back"): DesignPaint {
  if (typeof value === "string" || !("gradient" in value)) return colorPaint(value, ground, role);
  const dark = value.darkGradient ?? value.gradient;
  return {
    light: value.gradient.map((stop) => opaque(stop, ground.light)),
    dark: dark.map((stop) => opaque(stop, ground.dark)),
    ...direction(value.angle),
    level: role === "back" ? "quaternary" : "primary",
  };
}

function dimmed(color: string, dim: number): string {
  const [red, green, blue] = channels(color);
  return hexOf(red * (1 - dim), green * (1 - dim), blue * (1 - dim));
}

function groundOf(paint: DesignPaint): Ground {
  return { light: average(paint.light), dark: average(paint.dark) };
}

export function designPaintIsGradient(paint: DesignPaint): boolean {
  return paint.light.length > 1 || paint.dark.length > 1;
}

function numberList(value: WidgetValue): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list: number[] = [];
  for (const item of value) {
    if (typeof item !== "number") return undefined;
    list.push(item);
  }
  return list;
}

function textList(value: WidgetValue): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") return undefined;
    list.push(item);
  }
  return list;
}

function numberValue(value: WidgetValue): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function timeValue(value: WidgetValue): string | undefined {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;
}

function isIconName(value: unknown): value is WidgetIconName {
  return typeof value === "string" && Object.hasOwn(WIDGET_ICONS, value);
}

function iconValue(value: WidgetValue): WidgetIconName | undefined {
  return isIconName(value) ? value : undefined;
}

function textWidth(text: string, size: number): number {
  return Math.ceil(text.length * size * 0.55);
}

function box(key: string, w: number, h: number, flexH: boolean, flexV: boolean): DesignBox {
  return { key, w, h, flexH, flexV };
}

function chartShares(values: readonly number[]): number[] {
  const low = Math.min(0, ...values);
  const span = Math.max(...values) - low || 1;
  return values.map((value) => Math.min(1, Math.max(0, (value - low) / span)));
}

function timerText(at: number, now: number): string {
  const total = Math.abs(Math.round((at - now) / 1000));
  const parts = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  return parts.map((part, index) => (index === 0 ? String(part) : String(part).padStart(2, "0"))).join(":");
}

function defaultWeight(style: WidgetTextStyle): WidgetFontWeight {
  return style === "headline" ? "semibold" : "regular";
}

function stillDate(at: number, display: DesignDate["display"], context: Context): string {
  const sameDay = new Date(at).toDateString() === new Date(context.now).toDateString();
  const { format } = context.text;
  if (display === "time" || (display !== "date" && sameDay))
    return format.date(at, { hour: "numeric", minute: "2-digit" });
  return format.date(at, { weekday: "short", month: "short", day: "numeric" });
}

function resolveNode(
  node: WidgetNode,
  key: string,
  ground: Ground,
  parent: DesignAxis,
  context: Context,
): DesignNode | null {
  switch (node.type) {
    case "vstack":
    case "hstack":
    case "zstack": {
      const axis: DesignAxis = node.type === "vstack" ? "v" : node.type === "hstack" ? "h" : "z";
      const background = node.background ? paintOf(node.background, ground, "back") : null;
      const inner = background ? groundOf(background) : ground;
      const children = node.children.flatMap((child, index) => {
        const resolved = resolveNode(child, `${key}.${index}`, inner, axis, context);
        return resolved ? [resolved] : [];
      });
      const padding = node.padding ?? 0;
      const spacing = node.spacing ?? WIDGET_STACK_SPACING;
      const gaps = spacing * Math.max(0, children.length - 1);
      const fill = node.fill === true;
      const width =
        axis === "h"
          ? children.reduce((sum, child) => sum + child.w, 0) + gaps
          : Math.max(0, ...children.map((child) => child.w));
      const height =
        axis === "v"
          ? children.reduce((sum, child) => sum + child.h, 0) + gaps
          : Math.max(0, ...children.map((child) => child.h));
      return {
        ...box(key, width + padding * 2, height + padding * 2, fill, fill),
        type: "stack",
        axis,
        align: node.align ?? (axis === "v" ? "start" : "center"),
        spacing,
        padding,
        radius: node.radius ?? 0,
        fill,
        background,
        art: null,
        pinned: !fill && axis !== "z" && children.some((child) => child.type === "spacer"),
        children,
      };
    }
    case "text": {
      const style = WIDGET_TEXT_STYLES[node.style];
      const text = fillWidgetText(node.text, context.values);
      const lines = node.lines ?? 0;
      return {
        ...box(
          key,
          textWidth(text, style.size),
          style.line * Math.max(1, lines),
          (node.align === "center" || node.align === "end") && parent !== "h",
          false,
        ),
        type: "text",
        text,
        style: node.style,
        size: style.size,
        line: style.line,
        weight: node.weight ?? defaultWeight(node.style),
        design: node.design ?? "default",
        color: colorPaint(node.color ?? "primary", ground, "fore"),
        lines,
        align: node.align ?? null,
        hidden: widgetTextSlots(node.text).length > 0,
      };
    }
    case "date": {
      const iso = widgetBoundValue(node.date, context.values, timeValue);
      const at = iso === undefined ? context.now : Date.parse(iso);
      const style = WIDGET_TEXT_STYLES[node.style];
      const still = stillDate(at, node.display, context);
      const text = node.display === "timer" ? timerText(at, context.now) : still;
      return {
        ...box(key, textWidth(text, style.size), style.line, false, false),
        type: "date",
        at,
        display: node.display,
        text,
        still,
        style: node.style,
        size: style.size,
        line: style.line,
        weight: node.weight ?? defaultWeight(node.style),
        color: colorPaint(node.color ?? "primary", ground, "fore"),
      };
    }
    case "icon": {
      const name = widgetBoundValue(node.name, context.values, iconValue) ?? "circle";
      return {
        ...box(key, node.size, node.size, false, false),
        type: "icon",
        name,
        symbol: WIDGET_ICONS[name],
        size: node.size,
        color: colorPaint(node.color ?? "primary", ground, "fore"),
        art: null,
        url: node.action === "refresh" ? context.refreshUrl : "",
      };
    }
    case "picture":
      return {
        ...box(key, node.width ?? 0, node.height ?? 0, node.width === undefined, node.height === undefined),
        type: "picture",
        file: context.picture(node.picture),
        fit: node.fit,
        width: node.width ?? null,
        height: node.height ?? null,
        radius: node.radius ?? 0,
        placeholder: colorPaint(PLACEHOLDER, ground, "fore"),
      };
    case "shape": {
      const side = node.shape === "circle" ? (node.width ?? node.height) : undefined;
      const width = node.shape === "circle" ? side : node.width;
      const height = node.shape === "circle" ? side : node.height;
      return {
        ...box(
          key,
          width ?? 0,
          height ?? 0,
          width === undefined && (parent !== "h" || height === undefined),
          height === undefined && (parent === "h" || width === undefined),
        ),
        type: "shape",
        shape: node.shape,
        paint: paintOf(node.paint, ground, "fore"),
        width: width ?? null,
        height: height ?? null,
        radius: node.radius ?? 0,
        art: null,
      };
    }
    case "chart": {
      const points = widgetBoundValue(node.points, context.values, numberList) ?? [];
      const values = points.length >= 2 ? points : [];
      const labels = node.labels ? (widgetBoundValue(node.labels, context.values, textList) ?? []) : [];
      const { t, format } = context.text;
      const shown = labels.map((label, index) => ({ key: `${key}.label.${index}`, value: label }));
      const shares = chartShares(values);
      return {
        ...box(
          key,
          0,
          node.height + (shown.length > 0 ? WIDGET_LABEL_GAP + DESIGN_CHART_LABEL_HEIGHT : 0),
          true,
          false,
        ),
        type: "chart",
        kind: node.kind,
        values,
        shares,
        bars: shares.map((value, index) => ({ key: `${key}.bar.${index}`, value })),
        labels: shown,
        color: colorPaint(node.color, ground, "fore"),
        height: node.height,
        summary: t("mobile.widget.custom.trend", { values: format.list(values.map((value) => format.number(value))) }),
        art: null,
      };
    }
    case "progress": {
      const value = widgetBoundValue(node.value, context.values, numberValue) ?? 0;
      const share = Math.min(1, Math.max(0, value / node.max));
      const color = colorPaint(node.color, ground, "fore");
      const size = node.shape === "ring" ? (node.size ?? WIDGET_RING_SIZE) : 0;
      const label = node.label ? fillWidgetText(node.label, context.values) : "";
      const labelLine = WIDGET_TEXT_STYLES.caption.line;
      const { t, format } = context.text;
      return {
        ...box(
          key,
          size,
          node.shape === "ring" ? size : WIDGET_BAR_HEIGHT + (label ? labelLine + WIDGET_LABEL_GAP : 0),
          node.shape === "bar",
          false,
        ),
        type: "progress",
        shape: node.shape,
        share,
        color,
        track: solid(
          mixDesignColors(color.light[0] ?? FALLBACK_INK, ground.light, DESIGN_TRACK_OPACITY),
          mixDesignColors(color.dark[0] ?? FALLBACK_INK, ground.dark, DESIGN_TRACK_OPACITY),
          "tertiary",
        ),
        size,
        label,
        summary: t("mobile.widget.custom.progress", { value: format.number(value), max: format.number(node.max) }),
        art: null,
      };
    }
    case "spacer": {
      const size = node.size ?? 0;
      return {
        ...box(key, parent === "h" ? size : 0, parent === "v" ? size : 0, parent === "h", parent === "v"),
        type: "spacer",
        size,
        axis: parent,
      };
    }
  }
}

function share(total: number, fixed: number, count: number): number {
  return count > 0 ? Math.max(0, (total - fixed) / count) : 0;
}

function place(node: DesignNode, width: number, height: number): void {
  node.w = Math.max(0, Math.round(node.flexH ? width : Math.min(node.w, width)));
  node.h = Math.max(0, Math.round(node.flexV ? height : Math.min(node.h, height)));
  if (node.type !== "stack") return;
  const innerW = node.w - node.padding * 2;
  const innerH = node.h - node.padding * 2;
  const gaps = node.spacing * Math.max(0, node.children.length - 1);
  if (node.axis === "v") {
    const fixed = node.children.filter((child) => !child.flexV).reduce((sum, child) => sum + child.h, 0);
    const each = share(innerH - gaps, fixed, node.children.filter((child) => child.flexV).length);
    for (const child of node.children) place(child, innerW, child.flexV ? each : Math.min(child.h, innerH));
    return;
  }
  if (node.axis === "h") {
    const fixed = node.children.filter((child) => !child.flexH).reduce((sum, child) => sum + child.w, 0);
    const each = share(innerW - gaps, fixed, node.children.filter((child) => child.flexH).length);
    for (const child of node.children) place(child, child.flexH ? each : Math.min(child.w, innerW), innerH);
    return;
  }
  for (const child of node.children) place(child, innerW, innerH);
}

function wants(plan: DesignArtPlan, kind: DesignArtKind): boolean {
  return plan.kinds.has(kind);
}

function artPair(plan: DesignArtPlan, make: (dark: boolean) => CustomWidgetArtSpec): DesignArt | null {
  const light = make(false);
  const dark = make(true);
  const names = { light: customWidgetArtName(light), dark: customWidgetArtName(dark) };
  plan.used.add(names.light);
  plan.used.add(names.dark);
  const lightReady = plan.exists(names.light);
  const darkReady = plan.exists(names.dark);
  if (!lightReady) plan.requests.set(names.light, light);
  if (!darkReady) plan.requests.set(names.dark, dark);
  return lightReady && darkReady ? names : null;
}

function px(plan: DesignArtPlan, value: number): number {
  return Math.max(1, Math.round(value * plan.scale));
}

function colors(paint: DesignPaint, dark: boolean): string[] {
  return dark ? paint.dark : paint.light;
}

function attachArt(node: DesignNode, plan: DesignArtPlan): void {
  switch (node.type) {
    case "stack":
      if (node.background && designPaintIsGradient(node.background) && wants(plan, "fill")) {
        const background = node.background;
        node.art = artPair(plan, (dark) => ({
          kind: "fill",
          width: px(plan, node.w),
          height: px(plan, node.h),
          colors: colors(background, dark),
          from: background.from,
          to: background.to,
          shape: "rect",
          radius: 0,
        }));
      }
      for (const child of node.children) attachArt(child, plan);
      return;
    case "shape":
      if ((node.shape !== "rect" || designPaintIsGradient(node.paint)) && wants(plan, "fill")) {
        const paint = node.paint;
        node.art = artPair(plan, (dark) => ({
          kind: "fill",
          width: px(plan, node.w),
          height: px(plan, node.h),
          colors: colors(paint, dark),
          from: paint.from,
          to: paint.to,
          shape: node.shape,
          radius: px(plan, node.radius),
        }));
      }
      return;
    case "icon":
      if (wants(plan, "icon"))
        node.art = artPair(plan, (dark) => ({
          kind: "icon",
          size: px(plan, node.size),
          name: node.name,
          color: colors(node.color, dark)[0] ?? FALLBACK_INK,
        }));
      return;
    case "chart":
      if (wants(plan, "chart") && node.values.length > 0 && (node.kind !== "bar" || plan.barArt))
        node.art = artPair(plan, (dark) => ({
          kind: "chart",
          width: px(plan, node.w),
          height: px(plan, node.height),
          scale: plan.scale,
          chart: node.kind,
          shares: node.shares,
          color: colors(node.color, dark)[0] ?? FALLBACK_INK,
        }));
      return;
    case "progress":
      if (node.shape === "ring" && wants(plan, "ring"))
        node.art = artPair(plan, (dark) => ({
          kind: "ring",
          size: px(plan, node.size),
          scale: plan.scale,
          share: node.share,
          color: colors(node.color, dark)[0] ?? FALLBACK_INK,
          track: colors(node.track, dark)[0] ?? FALLBACK_INK,
        }));
      return;
    default:
      return;
  }
}

function rootStack(node: DesignNode, key: string): DesignStack {
  if (node.type === "stack") return { ...node, fill: true, flexH: true, flexV: true, pinned: false };
  return {
    ...box(key, node.w, node.h, true, true),
    type: "stack",
    axis: "z",
    align: "center",
    spacing: 0,
    padding: 0,
    radius: 0,
    fill: true,
    background: null,
    art: null,
    pinned: false,
    children: [node],
  };
}

function backgroundArt(
  plan: DesignArtPlan | null,
  family: WidgetDesignFamily,
  paint: DesignPaint,
  picture: string,
  dim: number,
): DesignArt | null {
  if (!plan) return null;
  const size = WIDGET_FAMILY_SIZES[family];
  if (picture) {
    if (dim <= 0 || !wants(plan, "picture")) return null;
    return artPair(plan, () => ({
      kind: "picture",
      width: px(plan, size.width),
      height: px(plan, size.height),
      picture,
      dim,
    }));
  }
  if (!designPaintIsGradient(paint) || !wants(plan, "fill")) return null;
  return artPair(plan, (dark) => ({
    kind: "fill",
    width: px(plan, size.width),
    height: px(plan, size.height),
    colors: colors(paint, dark),
    from: paint.from,
    to: paint.to,
    shape: "rect",
    radius: 0,
  }));
}

function isPictureBackground(value: WidgetBackground): value is WidgetPictureBackground {
  return typeof value !== "string" && "picture" in value;
}

function hasRefreshIcon(node: DesignNode): boolean {
  if (node.type === "icon") return node.url !== "";
  return "children" in node && node.children.some(hasRefreshIcon);
}

function familyProps(
  input: DesignResolveInput,
  family: WidgetDesignFamily,
  context: Context,
  background: DesignPaint,
  picture: string,
  dim: number,
): DesignFamilyProps {
  const size = WIDGET_FAMILY_SIZES[family];
  const resolved = resolveNode(input.design.families[family], family, groundOf(background), "v", context);
  const root = rootStack(
    resolved ?? { ...box(`${family}.empty`, 0, 0, false, true), type: "spacer", size: 0, axis: "v" },
    `${family}.root`,
  );
  place(root, size.width - WIDGET_CONTENT_MARGIN * 2, size.height - WIDGET_CONTENT_MARGIN * 2);
  if (input.art) attachArt(root, input.art);
  return {
    root,
    art: backgroundArt(input.art, family, background, picture, dim),
    refreshes: Boolean(context.refreshUrl) && hasRefreshIcon(root),
  };
}

export function resolveCustomWidgetDesign(input: DesignResolveInput): CustomWidgetDesignProps {
  const context: Context = {
    values: input.design.values,
    text: input.text,
    now: input.now,
    picture: input.picture,
    refreshUrl: input.refreshUrl ?? "",
  };
  const base = input.design.background;
  const neutral: Ground = { light: SYSTEM_BACKGROUND.light, dark: SYSTEM_BACKGROUND.dark };
  const picture = isPictureBackground(base) ? input.picture(base.picture) : "";
  const dim = isPictureBackground(base) ? (base.dim ?? 0) : 0;
  const tone = isPictureBackground(base) ? dimmed(PICTURE_TONES[base.tone], dim) : "";
  const background = isPictureBackground(base) ? solid(tone, tone, "quaternary") : paintOf(base, neutral, "back");
  const family = (name: WidgetDesignFamily) => familyProps(input, name, context, background, picture, dim);
  return {
    background,
    picture,
    dim,
    families: {
      small: family("small"),
      medium: family("medium"),
      large: family("large"),
      extraLarge: family("extraLarge"),
    },
  };
}
