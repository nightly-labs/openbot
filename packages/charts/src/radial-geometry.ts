import { arc } from "d3-shape";
import { cubicBezier } from "./chart-motion";

export const TAU = Math.PI * 2;

const FULL_TURN_EPSILON = 1e-6;

export type Point = Readonly<{ x: number; y: number }>;

export type ArcShape = Readonly<{
  inner: number;
  outer: number;
  start: number;
  end: number;
  corner?: number;
  pad?: number;
  padRadius?: number;
}>;

export type ArcBounds = Readonly<{ minX: number; maxX: number; minY: number; maxY: number }>;

export type ArcFrame = Readonly<{ radius: number; cx: number; cy: number }>;

const arcGenerator = arc<ArcShape>()
  .innerRadius((shape) => Math.max(0, shape.inner))
  .outerRadius((shape) => Math.max(0, shape.outer))
  .startAngle((shape) => shape.start)
  .endAngle((shape) => shape.end)
  .cornerRadius((shape) => shape.corner ?? 0)
  .padAngle((shape) => shape.pad ?? 0)
  .padRadius((shape) => shape.padRadius ?? Math.sqrt(shape.inner ** 2 + shape.outer ** 2));

export function arcPath(shape: ArcShape): string {
  if (shape.outer <= 0 || shape.outer <= shape.inner) return "";
  return arcGenerator(shape) ?? "";
}

export function degreesToRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function polar(angle: number, radius: number): Point {
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius };
}

export function pointerAngle(dx: number, dy: number): number {
  const angle = Math.atan2(dx, -dy);
  return angle < 0 ? angle + TAU : angle;
}

export function angleFraction(angle: number, start: number, end: number): number | null {
  const span = end - start;
  if (span === 0) return null;
  const direction = Math.sign(span);
  const offset = ((((angle - start) * direction) % TAU) + TAU) % TAU;
  const length = Math.abs(span);
  if (length >= TAU - FULL_TURN_EPSILON) return offset / TAU;
  return offset <= length ? offset / length : null;
}

export function isFullTurn(start: number, end: number): boolean {
  return Math.abs(end - start) >= TAU - FULL_TURN_EPSILON;
}

export function circlePath(radius: number, start: number, end: number): string {
  if (radius <= 0) return "";
  const from = polar(start, radius);
  if (isFullTurn(start, end)) {
    const half = polar(start + Math.PI, radius);
    return `M${from.x},${from.y}A${radius},${radius} 0 1 1 ${half.x},${half.y}A${radius},${radius} 0 1 1 ${from.x},${from.y}`;
  }
  const to = polar(end, radius);
  const large = Math.abs(end - start) > Math.PI ? 1 : 0;
  const sweep = end > start ? 1 : 0;
  return `M${from.x},${from.y}A${radius},${radius} 0 ${large} ${sweep} ${to.x},${to.y}`;
}

export function outwardTransform(x: number, y: number, direction: Point): string {
  return `translate(${x}px, ${y}px) translate(${-50 + 50 * direction.x}%, ${-50 + 50 * direction.y}%)`;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function arcBounds(start: number, end: number, centerRoom: number): ArcBounds {
  const low = Math.min(start, end);
  const high = Math.max(start, end);
  const points: Point[] = [
    { x: -centerRoom, y: -centerRoom },
    { x: centerRoom, y: centerRoom },
    polar(low, 1),
    polar(high, 1),
  ];
  for (let quarter = Math.ceil(low / (Math.PI / 2)); quarter * (Math.PI / 2) <= high; quarter += 1) {
    points.push(polar(quarter * (Math.PI / 2), 1));
  }
  return {
    minX: Math.min(...points.map((point) => point.x)),
    maxX: Math.max(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
    maxY: Math.max(...points.map((point) => point.y)),
  };
}

export function fitArc(width: number, height: number, bounds: ArcBounds, reach: number): ArcFrame {
  const spanX = bounds.maxX - bounds.minX;
  const spanY = bounds.maxY - bounds.minY;
  const scale = Math.max(0, Math.min(width / spanX, height / spanY));
  const radius = scale / reach;
  return {
    radius,
    cx: width / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
    cy: height / 2 - ((bounds.minY + bounds.maxY) / 2) * scale,
  };
}

export const OUT_EASE = cubicBezier(0.23, 1, 0.32, 1);

export const RISE_EASE = cubicBezier(0.2, 0.8, 0.2, 1);
