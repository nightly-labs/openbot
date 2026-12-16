import { WIDGET_ICON_SHAPES } from "@openbot/brand/widget-icons";
import {
  type CustomWidgetDesign,
  fillWidgetText,
  WIDGET_BAR_HEIGHT,
  WIDGET_CONTENT_MARGIN,
  WIDGET_CORNER_RADIUS,
  WIDGET_DESIGN_FAMILIES,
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
  type WidgetValue,
  widgetBoundValue,
} from "@openbot/contracts/custom-widget-design";
import {
  WIDGET_SYSTEM_BACKGROUND,
  type WidgetAppearance,
  widgetColorShade,
  widgetGradientStops,
} from "./custom-widget-checks";

export const CUSTOM_WIDGET_PREVIEW_WIDTH = 748;

const PAGE_GAP = 24;

const PAGE_BACKGROUND: Record<WidgetAppearance, string> = { light: "#E5E5EA", dark: "#000000" };

const FAMILY_ROWS: readonly (readonly WidgetDesignFamily[])[] = [
  ["small", "medium"],
  ["large", "extraLarge"],
];

const FAMILY_LABELS: Record<WidgetDesignFamily, string> = {
  small: "small",
  medium: "medium",
  large: "large",
  extraLarge: "extraLarge (tall)",
};

const FONT_WEIGHTS: Record<WidgetFontWeight, number> = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  heavy: 800,
};

const FONT_FAMILIES: Record<WidgetFontDesign, string> = {
  default: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif",
  rounded: "ui-rounded, 'SF Pro Rounded', -apple-system, system-ui, sans-serif",
  monospaced: "ui-monospace, 'SF Mono', SFMono-Regular, Menlo, monospace",
  serif: "ui-serif, 'New York', Georgia, serif",
};

const ALIGN: Record<"start" | "center" | "end", string> = { start: "flex-start", center: "center", end: "flex-end" };

export type WidgetPictureUrls = ReadonlyMap<string, string>;

interface RenderContext {
  appearance: WidgetAppearance;
  values: Readonly<Record<string, WidgetValue>>;
  pictures: WidgetPictureUrls;
  now: Date;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function style(entries: Record<string, string | number | undefined>): string {
  return Object.entries(entries)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}:${typeof value === "number" ? `${value}px` : value}`)
    .join(";");
}

function colorCss(color: WidgetColor, context: RenderContext): string {
  return widgetColorShade(color, context.appearance);
}

function paintCss(paint: WidgetPaint, context: RenderContext): string {
  const stops = widgetGradientStops(paint, context.appearance);
  if (stops && typeof paint !== "string" && "angle" in paint)
    return `linear-gradient(${paint.angle}deg, ${stops.join(", ")})`;
  if (typeof paint !== "string" && "gradient" in paint) return "transparent";
  return colorCss(paint, context);
}

function textValue(text: string, context: RenderContext): string {
  return escapeHtml(fillWidgetText(text, context.values));
}

function textCss(
  node: { style: keyof typeof WIDGET_TEXT_STYLES; weight?: WidgetFontWeight; design?: WidgetFontDesign },
  color: WidgetColor,
  context: RenderContext,
): Record<string, string | number | undefined> {
  const metrics = WIDGET_TEXT_STYLES[node.style];
  return {
    "font-size": metrics.size,
    "line-height": metrics.line,
    "font-weight": String(FONT_WEIGHTS[node.weight ?? (node.style === "headline" ? "semibold" : "regular")]),
    "font-family": FONT_FAMILIES[node.design ?? "default"],
    color: colorCss(color, context),
  };
}

function dateText(display: "time" | "date" | "relative" | "timer", time: Date, now: Date): string {
  if (display === "time") return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(time);
  if (display === "date")
    return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(time);
  const seconds = Math.round((time.getTime() - now.getTime()) / 1000);
  if (display === "relative") {
    const hours = Math.round(seconds / 3600);
    return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
      Math.abs(hours) >= 1 ? hours : Math.round(seconds / 60),
      Math.abs(hours) >= 1 ? "hour" : "minute",
    );
  }
  const total = Math.abs(seconds);
  const parts = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  return parts.map((part, index) => (index === 0 ? String(part) : String(part).padStart(2, "0"))).join(":");
}

function iconSvg(name: WidgetIconName, size: number, color: string): string {
  const shapes = WIDGET_ICON_SHAPES[name]
    .map(([kind, attributes]) => {
      const rendered = Object.entries(attributes)
        .map(([attribute, value]) => `${attribute}="${escapeHtml(value)}"`)
        .join(" ");
      return `<${kind} ${rendered}/>`;
    })
    .join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="${color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block">${shapes}</svg>`;
}

function iconName(value: WidgetValue): WidgetIconName | undefined {
  return typeof value === "string" && isIconName(value) ? value : undefined;
}

function isIconName(value: string): value is WidgetIconName {
  return Object.hasOwn(WIDGET_ICONS, value);
}

function chartSvg(points: number[], kind: "bar" | "line" | "area", color: string, height: number): string {
  const width = 100;
  const top = Math.max(...points);
  const low = Math.min(...points);
  const bottom = Math.min(0, low);
  const span = top - bottom || 1;
  const y = (point: number) => height - ((point - bottom) / span) * (height - 2) - 1;
  if (kind === "bar") {
    const slot = width / points.length;
    const bars = points
      .map((point, index) => {
        const barTop = y(point);
        return `<rect x="${(index * slot + slot * 0.18).toFixed(2)}" y="${barTop.toFixed(2)}" width="${(slot * 0.64).toFixed(2)}" height="${Math.max(height - barTop, 1).toFixed(2)}" rx="1.5" fill="${color}"/>`;
      })
      .join("");
    return `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="display:block">${bars}</svg>`;
  }
  const step = width / (points.length - 1);
  const line = points.map((point, index) => `${(index * step).toFixed(2)},${y(point).toFixed(2)}`).join(" ");
  const area =
    kind === "area"
      ? `<polygon points="0,${height} ${line} ${width},${height}" fill="${color}" fill-opacity="0.3" stroke="none"/>`
      : "";
  return `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="display:block">${area}<polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

function progressHtml(node: Extract<WidgetNode, { type: "progress" }>, context: RenderContext, inRow: boolean): string {
  const value = widgetBoundValue(node.value, context.values, (raw) => (typeof raw === "number" ? raw : undefined)) ?? 0;
  const share = Math.min(1, Math.max(0, value / node.max));
  const color = colorCss(node.color, context);
  const label =
    node.label === undefined
      ? ""
      : `<div style="${style({ ...textCss({ style: "caption", weight: "semibold" }, node.color, context), "white-space": "nowrap" })}">${textValue(node.label, context)}</div>`;
  if (node.shape === "bar") {
    const bar = `<div style="${style({ height: WIDGET_BAR_HEIGHT, "border-radius": WIDGET_BAR_HEIGHT / 2, background: `${color}33`, overflow: "hidden", "flex-shrink": "0" })}"><div style="${style({ width: `${(share * 100).toFixed(1)}%`, height: "100%", background: color, "border-radius": WIDGET_BAR_HEIGHT / 2 })}"></div></div>`;
    return `<div style="${style({ display: "flex", "flex-direction": "column", gap: WIDGET_LABEL_GAP, "align-self": inRow ? "center" : "stretch", "flex-shrink": "0", flex: inRow ? "1 1 0" : undefined, "min-width": "0" })}">${label}${bar}</div>`;
  }
  const size = node.size ?? WIDGET_RING_SIZE;
  const stroke = Math.max(3, size / 8);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ring = `<svg width="${size}" height="${size}" style="position:absolute;inset:0;transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="${color}" stroke-opacity="0.2" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(circumference * share).toFixed(2)} ${circumference.toFixed(2)}"/></svg>`;
  return `<div style="${style({ position: "relative", width: size, height: size, display: "flex", "align-items": "center", "justify-content": "center", "flex-shrink": "0" })}">${ring}<div style="position:relative">${label}</div></div>`;
}

function stackHtml(node: Extract<WidgetNode, { children: WidgetNode[] }>, context: RenderContext): string {
  const children = node.children.map((child) => nodeHtml(child, context, node.type));
  const common = {
    padding: node.padding ?? 0,
    background: node.background === undefined ? undefined : paintCss(node.background, context),
    "border-radius": node.radius,
    overflow: node.background === undefined && node.radius === undefined ? undefined : "hidden",
    "box-sizing": "border-box",
    "min-width": "0",
    "min-height": "0",
    flex: node.fill ? "1 1 0" : undefined,
    "align-self": node.fill ? "stretch" : undefined,
  };
  if (node.type === "zstack") {
    const align = ALIGN[node.align ?? "center"];
    const layered = children.map(
      (child) =>
        `<div style="grid-area:1/1;display:flex;align-items:${align};justify-content:${align};min-width:0;min-height:0">${child}</div>`,
    );
    return `<div style="${style({ ...common, display: "grid" })}">${layered.join("")}</div>`;
  }
  const vertical = node.type === "vstack";
  return `<div style="${style({
    ...common,
    display: "flex",
    "flex-direction": vertical ? "column" : "row",
    gap: node.spacing ?? WIDGET_STACK_SPACING,
    "align-items": ALIGN[node.align ?? (vertical ? "start" : "center")],
  })}">${children.join("")}</div>`;
}

function nodeHtml(node: WidgetNode, context: RenderContext, parent: WidgetNode["type"] | "root"): string {
  const along = parent === "hstack" ? "width" : "height";
  switch (node.type) {
    case "vstack":
    case "hstack":
    case "zstack":
      return stackHtml(node, context);
    case "text": {
      const lines = node.lines;
      return `<div style="${style({
        ...textCss(node, node.color ?? "primary", context),
        "text-align": node.align ?? "start",
        "min-width": "0",
        "overflow-wrap": "anywhere",
        ...(lines === undefined
          ? {}
          : {
              display: "-webkit-box",
              "-webkit-box-orient": "vertical",
              "-webkit-line-clamp": String(lines),
              overflow: "hidden",
            }),
        ...(node.align === "center" || node.align === "end" ? { "align-self": "stretch" } : {}),
      })}">${textValue(node.text, context)}</div>`;
    }
    case "date": {
      const raw = widgetBoundValue(node.date, context.values, (value) =>
        typeof value === "string" ? value : undefined,
      );
      const time = raw === undefined ? context.now : new Date(raw);
      return `<div style="${style({ ...textCss(node, node.color ?? "primary", context), "white-space": "nowrap", "font-variant-numeric": "tabular-nums" })}">${escapeHtml(dateText(node.display, time, context.now))}</div>`;
    }
    case "icon": {
      const name = widgetBoundValue(node.name, context.values, iconName) ?? "circle";
      return iconSvg(name, node.size, colorCss(node.color ?? "primary", context));
    }
    case "picture": {
      const url = context.pictures.get(node.picture);
      const flexible = node.width === undefined || node.height === undefined;
      const box = style({
        width: node.width ?? "100%",
        height: node.height ?? "100%",
        "min-height": node.height === undefined ? "0" : undefined,
        "border-radius": node.radius,
        "object-fit": node.fit === "fit" ? "contain" : "cover",
        flex: flexible && parent !== "zstack" && parent !== "root" ? "1 1 0" : "none",
        display: "block",
        background: url ? undefined : "#8E8E9355",
      });
      return url ? `<img src="${url}" alt="" style="${box}">` : `<div style="${box}"></div>`;
    }
    case "shape": {
      const radius = node.shape === "rect" ? (node.radius ?? 0) : 9999;
      const flexible = node.width === undefined && node.height === undefined;
      return `<div style="${style({
        width:
          node.width ??
          (node.shape === "circle" ? node.height : undefined) ??
          (parent === "hstack" ? undefined : "100%"),
        height:
          node.height ??
          (node.shape === "circle" ? node.width : undefined) ??
          (parent === "hstack" || parent === "zstack" ? "100%" : undefined),
        "align-self": node.width === undefined && parent !== "hstack" ? "stretch" : undefined,
        "border-radius": radius,
        background: paintCss(node.paint, context),
        flex: flexible && parent !== "zstack" ? "1 1 0" : "none",
        "min-height": "0",
      })}"></div>`;
    }
    case "chart": {
      const points =
        widgetBoundValue(node.points, context.values, (value) =>
          Array.isArray(value) && value.every((entry) => typeof entry === "number")
            ? value.filter((entry) => typeof entry === "number")
            : undefined,
        ) ?? [];
      const labels =
        node.labels === undefined
          ? []
          : (widgetBoundValue(node.labels, context.values, (value) =>
              Array.isArray(value) ? value.map(String) : undefined,
            ) ?? []);
      const chart = points.length >= 2 ? chartSvg(points, node.kind, colorCss(node.color, context), node.height) : "";
      const labelRow =
        labels.length === 0
          ? ""
          : `<div style="${style({ display: "flex", "justify-content": "space-between", ...textCss({ style: "caption2" }, node.color, context) })}">${labels.map((label) => `<span style="${node.kind === "bar" ? "flex:1 1 0;text-align:center" : ""}">${escapeHtml(label)}</span>`).join("")}</div>`;
      return `<div style="${style({ display: "flex", "flex-direction": "column", gap: WIDGET_LABEL_GAP, "align-self": "stretch", "flex-shrink": "0", "min-width": "0", flex: parent === "hstack" ? "1 1 0" : undefined })}"><div style="height:${node.height}px">${chart}</div>${labelRow}</div>`;
    }
    case "progress":
      return progressHtml(node, context, parent === "hstack");
    case "spacer":
      return `<div style="${style({ flex: "1 1 0", [`min-${along}`]: node.size ?? 0 })}"></div>`;
  }
}

function backgroundHtml(background: WidgetBackground, context: RenderContext): string {
  if (typeof background !== "string" && "picture" in background) {
    const url = context.pictures.get(background.picture);
    const picture = url
      ? `<img src="${url}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
      : `<div style="position:absolute;inset:0;background:#8E8E93"></div>`;
    const dim = background.dim
      ? `<div style="position:absolute;inset:0;background:rgba(0,0,0,${background.dim})"></div>`
      : "";
    return `${picture}${dim}`;
  }
  return `<div style="position:absolute;inset:0;background:${paintCss(background, context)}"></div>`;
}

function familyHtml(design: CustomWidgetDesign, family: WidgetDesignFamily, context: RenderContext): string {
  const size = WIDGET_FAMILY_SIZES[family];
  const root = design.families[family];
  const rootIsStack = "children" in root;
  const content = rootIsStack
    ? `<div style="position:absolute;inset:${WIDGET_CONTENT_MARGIN}px;display:flex;flex-direction:column;overflow:hidden"><div style="flex:1 1 0;display:flex;flex-direction:column;min-height:0">${nodeHtml({ ...root, fill: true }, context, "root")}</div></div>`
    : `<div style="position:absolute;inset:${WIDGET_CONTENT_MARGIN}px;display:flex;align-items:center;justify-content:center;overflow:hidden">${nodeHtml(root, context, "root")}</div>`;
  const label = `<div style="font:500 12px/16px -apple-system,system-ui,sans-serif;color:${context.appearance === "dark" ? "#8E8E93" : "#6C6C70"};margin-bottom:6px">${FAMILY_LABELS[family]} ${size.width}x${size.height}</div>`;
  return `<div>${label}<div style="position:relative;width:${size.width}px;height:${size.height}px;border-radius:${WIDGET_CORNER_RADIUS}px;overflow:hidden;background:${WIDGET_SYSTEM_BACKGROUND[context.appearance]};box-shadow:0 1px 3px rgba(0,0,0,0.18)">${backgroundHtml(design.background, context)}${content}</div></div>`;
}

export function customWidgetPreviewHtml(
  design: CustomWidgetDesign,
  appearance: WidgetAppearance,
  pictures: WidgetPictureUrls,
  now: Date,
): string {
  const context: RenderContext = { appearance, values: design.values ?? {}, pictures, now };
  const rows = FAMILY_ROWS.map(
    (row) =>
      `<div style="display:flex;gap:${PAGE_GAP}px;align-items:flex-start">${row
        .filter((family) => WIDGET_DESIGN_FAMILIES.includes(family))
        .map((family) => familyHtml(design, family, context))
        .join("")}</div>`,
  ).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}html,body{margin:0;background:${PAGE_BACKGROUND[appearance]};-webkit-font-smoothing:antialiased}</style></head><body><main style="display:flex;flex-direction:column;gap:${PAGE_GAP}px;padding:${PAGE_GAP}px">${rows}</main></body></html>`;
}
