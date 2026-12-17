import { WIDGET_ICON_SHAPES } from "@openbot/brand/widget-icons";
import {
  FilterMode,
  ImageFormat,
  MipmapMode,
  PaintStyle,
  type SkCanvas,
  Skia,
  type SkPaint,
  StrokeCap,
  StrokeJoin,
  TileMode,
} from "@shopify/react-native-skia";
import { Directory, File } from "expo-file-system";
import { supportLog, supportLogValue } from "@/features/support/model/support-log";
import { CUSTOM_WIDGET_ART_FOLDER, type CustomWidgetArtSpec } from "./custom-widget-art-spec";
import {
  DESIGN_AREA_OPACITY,
  DESIGN_BAR_RADIUS,
  DESIGN_CHART_INSET,
  DESIGN_ICON_STROKE,
  DESIGN_LINE_WIDTH,
  designBarRects,
  designChartPoints,
  designRingStroke,
} from "./custom-widget-design";

const ICON_VIEWBOX = 20;

const writing = new Set<string>();
let generation = 0;

function artFolder(dir: string): Directory | null {
  return dir ? new Directory(dir, CUSTOM_WIDGET_ART_FOLDER) : null;
}

export function customWidgetArtFiles(dir: string): string[] {
  const folder = artFolder(dir);
  try {
    return folder?.exists ? folder.list().map((entry) => `${CUSTOM_WIDGET_ART_FOLDER}/${entry.name}`) : [];
  } catch {
    return [];
  }
}

function cssColor(hex: string): string {
  return hex.slice(0, 7);
}

function fillPaint(color: string): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(cssColor(color)));
  return paint;
}

function strokePaint(color: string, width: number): SkPaint {
  const paint = fillPaint(color);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  return paint;
}

function drawFill(canvas: SkCanvas, spec: Extract<CustomWidgetArtSpec, { kind: "fill" }>): void {
  const { width, height } = spec;
  const paint = fillPaint(spec.colors[0] ?? "#000000");
  if (spec.colors.length > 1)
    paint.setShader(
      Skia.Shader.MakeLinearGradient(
        Skia.Point(spec.from.x * width, spec.from.y * height),
        Skia.Point(spec.to.x * width, spec.to.y * height),
        spec.colors.map((color) => Skia.Color(cssColor(color))),
        null,
        TileMode.Clamp,
      ),
    );
  if (spec.shape === "circle") {
    canvas.drawCircle(width / 2, height / 2, Math.min(width, height) / 2, paint);
    return;
  }
  const radius = spec.shape === "capsule" ? Math.min(width, height) / 2 : Math.min(spec.radius, width / 2, height / 2);
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(0, 0, width, height), radius, radius), paint);
}

async function drawPicture(
  dir: string,
  canvas: SkCanvas,
  spec: Extract<CustomWidgetArtSpec, { kind: "picture" }>,
): Promise<boolean> {
  const source = new File(dir, spec.picture);
  if (!source.exists) return false;
  const image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(await source.base64()));
  if (!image) return false;
  const scale = Math.max(spec.width / image.width(), spec.height / image.height());
  const cropWidth = spec.width / scale;
  const cropHeight = spec.height / scale;
  canvas.drawImageRectOptions(
    image,
    Skia.XYWHRect((image.width() - cropWidth) / 2, (image.height() - cropHeight) / 2, cropWidth, cropHeight),
    Skia.XYWHRect(0, 0, spec.width, spec.height),
    FilterMode.Linear,
    MipmapMode.Linear,
    fillPaint("#FFFFFF"),
  );
  const shade = Skia.Paint();
  shade.setColor(Skia.Color(`rgba(0, 0, 0, ${spec.dim})`));
  canvas.drawRect(Skia.XYWHRect(0, 0, spec.width, spec.height), shade);
  return true;
}

function drawIcon(canvas: SkCanvas, spec: Extract<CustomWidgetArtSpec, { kind: "icon" }>): void {
  const unit = spec.size / ICON_VIEWBOX;
  canvas.save();
  canvas.scale(unit, unit);
  for (const [tag, attributes] of WIDGET_ICON_SHAPES[spec.name]) {
    const width = Number(attributes["stroke-width"] ?? DESIGN_ICON_STROKE);
    const paint = strokePaint(spec.color, Number.isFinite(width) ? width : DESIGN_ICON_STROKE);
    const number = (name: string) => Number(attributes[name] ?? 0);
    if (tag === "path") {
      const path = attributes.d ? Skia.Path.MakeFromSVGString(attributes.d) : null;
      if (path) canvas.drawPath(path, paint);
    } else if (tag === "circle") {
      canvas.drawCircle(number("cx"), number("cy"), number("r"), paint);
    } else if (tag === "ellipse") {
      const rx = number("rx");
      const ry = number("ry");
      canvas.drawOval(Skia.XYWHRect(number("cx") - rx, number("cy") - ry, rx * 2, ry * 2), paint);
    } else {
      const rx = number("rx");
      canvas.drawRRect(
        Skia.RRectXY(Skia.XYWHRect(number("x"), number("y"), number("width"), number("height")), rx, rx),
        paint,
      );
    }
  }
  canvas.restore();
}

function drawChart(canvas: SkCanvas, spec: Extract<CustomWidgetArtSpec, { kind: "chart" }>): void {
  const { width, height, scale } = spec;
  const inset = DESIGN_CHART_INSET * scale;
  if (spec.chart === "bar") {
    const paint = fillPaint(spec.color);
    for (const bar of designBarRects(spec.shares, width, height, inset)) {
      const radius = Math.min(DESIGN_BAR_RADIUS * scale, bar.width / 2, bar.height / 2);
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(bar.x, bar.y, bar.width, bar.height), radius, radius), paint);
    }
    return;
  }
  const points = designChartPoints(spec.shares, width, height, inset);
  const trace = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ");
  const first = points[0];
  const last = points.at(-1);
  if (spec.chart === "area" && first && last) {
    const area = Skia.Path.MakeFromSVGString(`M${first.x} ${height} ${trace.replace("M", "L")} L${last.x} ${height} Z`);
    const shade = fillPaint(spec.color);
    shade.setAlphaf(DESIGN_AREA_OPACITY);
    if (area) canvas.drawPath(area, shade);
  }
  const path = Skia.Path.MakeFromSVGString(trace);
  if (path) canvas.drawPath(path, strokePaint(spec.color, DESIGN_LINE_WIDTH * scale));
}

function drawRing(canvas: SkCanvas, spec: Extract<CustomWidgetArtSpec, { kind: "ring" }>): void {
  const stroke = designRingStroke(spec.size / spec.scale) * spec.scale;
  const radius = (spec.size - stroke) / 2;
  const center = spec.size / 2;
  canvas.drawCircle(center, center, radius, strokePaint(spec.track, stroke));
  if (spec.share <= 0) return;
  const oval = Skia.XYWHRect(center - radius, center - radius, radius * 2, radius * 2);
  canvas.drawArc(oval, -90, Math.min(359.9, spec.share * 360), false, strokePaint(spec.color, stroke));
}

async function drawArt(dir: string, spec: CustomWidgetArtSpec): Promise<string | null> {
  const width = spec.kind === "icon" || spec.kind === "ring" ? spec.size : spec.width;
  const height = spec.kind === "icon" || spec.kind === "ring" ? spec.size : spec.height;
  const surface = Skia.Surface.Make(Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
  if (!surface) return null;
  const canvas = surface.getCanvas();
  switch (spec.kind) {
    case "fill":
      drawFill(canvas, spec);
      break;
    case "picture":
      if (!(await drawPicture(dir, canvas, spec))) return null;
      break;
    case "icon":
      drawIcon(canvas, spec);
      break;
    case "chart":
      drawChart(canvas, spec);
      break;
    case "ring":
      drawRing(canvas, spec);
      break;
  }
  surface.flush();
  return surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG);
}

export async function drawCustomWidgetArt(dir: string, requests: ReadonlyMap<string, CustomWidgetArtSpec>) {
  const folder = artFolder(dir);
  if (!folder) return 0;
  let written = 0;
  const started = generation;
  for (const [name, spec] of requests) {
    if (started !== generation) break;
    const file = new File(dir, name);
    if (file.exists || writing.has(file.uri)) continue;
    writing.add(file.uri);
    try {
      folder.create({ intermediates: true, idempotent: true });
      const data = await drawArt(dir, spec);
      if (data && started === generation && !file.exists) {
        file.writeSync(data, { encoding: "base64" });
        written += 1;
      }
    } catch (error) {
      supportLog.add("warn", "app", `Widget picture not drawn: ${supportLogValue(error)}`);
    } finally {
      writing.delete(file.uri);
    }
  }
  return written;
}

export function keepCustomWidgetArt(dir: string, used: ReadonlySet<string>): void {
  const folder = artFolder(dir);
  try {
    if (!folder?.exists) return;
    for (const entry of folder.list())
      if (!used.has(`${CUSTOM_WIDGET_ART_FOLDER}/${entry.name}`) && !writing.has(entry.uri)) entry.delete();
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not removed: ${supportLogValue(error)}`);
  }
}

export function removeCustomWidgetArt(dir: string): void {
  generation += 1;
  const folder = artFolder(dir);
  try {
    if (folder?.exists) folder.delete();
  } catch (error) {
    supportLog.add("warn", "app", `Widget pictures not removed: ${supportLogValue(error)}`);
  }
}
