export type GanttLinkType = "FS" | "SS" | "FF" | "SF";

export type GanttPoint = readonly [number, number];

export type GanttLinkEnds = Readonly<{ x0: number; y0: number; x1: number; y1: number; type: GanttLinkType }>;

export type GanttLinkGeometry = Readonly<{ d: string; arrow: string; length: number }>;

const STUB = 10;
const CORNER_RADIUS = 6;
const ARROW_SIZE = 6;

export function ganttExitDirection(type: GanttLinkType): 1 | -1 {
  return type.startsWith("F") ? 1 : -1;
}

export function ganttEntryDirection(type: GanttLinkType): 1 | -1 {
  return type.endsWith("S") ? 1 : -1;
}

function verticalRun(out: 1 | -1, into: 1 | -1, s0: number, s1: number): number | null {
  if (out === 1 && into === 1) return s0 <= s1 ? s0 : null;
  if (out === -1 && into === 1) return Math.min(s0, s1);
  if (out === 1 && into === -1) return Math.max(s0, s1);
  return s0 >= s1 ? s0 : null;
}

export function ganttLinkPoints(ends: GanttLinkEnds, rowHeight: number, dropInto: number): GanttPoint[] {
  const { x0, y0, x1, y1, type } = ends;
  const out = ganttExitDirection(type);
  const into = ganttEntryDirection(type);
  const s0 = x0 + out * STUB;
  const s1 = x1 - into * STUB;
  const run = verticalRun(out, into, s0, s1);
  if (run === null && out === 1 && into === 1 && x1 >= x0 - STUB && y1 !== y0) {
    const x = Math.max(s0, x1 + STUB);
    const yEnd = y1 > y0 ? y1 - dropInto : y1 + dropInto;
    return [
      [x0, y0],
      [x, y0],
      [x, yEnd],
    ];
  }
  if (run !== null) {
    return [
      [x0, y0],
      [run, y0],
      [run, y1],
      [x1, y1],
    ];
  }
  const middle = y1 >= y0 ? y0 + rowHeight / 2 : y0 - rowHeight / 2;
  return [
    [x0, y0],
    [s0, y0],
    [s0, middle],
    [s1, middle],
    [s1, y1],
    [x1, y1],
  ];
}

function simplify(points: readonly GanttPoint[]): GanttPoint[] {
  const result: GanttPoint[] = [];
  for (const point of points) {
    const previous = result.at(-1);
    if (previous && previous[0] === point[0] && previous[1] === point[1]) continue;
    const before = result.at(-2);
    if (
      previous &&
      before &&
      ((before[0] === previous[0] && previous[0] === point[0]) ||
        (before[1] === previous[1] && previous[1] === point[1]))
    ) {
      result[result.length - 1] = point;
      continue;
    }
    result.push(point);
  }
  return result;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function elbowPath(points: readonly GanttPoint[]): string {
  const [first, ...rest] = points;
  if (!first) return "";
  let d = `M${round(first[0])},${round(first[1])}`;
  rest.forEach((current, index) => {
    const previous = points[index] ?? current;
    const next = rest[index + 1];
    if (!next) {
      d += `L${round(current[0])},${round(current[1])}`;
      return;
    }
    const inLength = Math.hypot(current[0] - previous[0], current[1] - previous[1]);
    const outLength = Math.hypot(next[0] - current[0], next[1] - current[1]);
    const radius = Math.min(CORNER_RADIUS, inLength / 2, outLength / 2);
    if (radius <= 0) {
      d += `L${round(current[0])},${round(current[1])}`;
      return;
    }
    const ax = current[0] - ((current[0] - previous[0]) / inLength) * radius;
    const ay = current[1] - ((current[1] - previous[1]) / inLength) * radius;
    const bx = current[0] + ((next[0] - current[0]) / outLength) * radius;
    const by = current[1] + ((next[1] - current[1]) / outLength) * radius;
    d += `L${round(ax)},${round(ay)}Q${round(current[0])},${round(current[1])} ${round(bx)},${round(by)}`;
  });
  return d;
}

function endDirection(points: readonly GanttPoint[]): GanttPoint {
  const last = points.at(-1);
  const before = points.at(-2);
  if (!last || !before) return [1, 0];
  const dx = last[0] - before[0];
  const dy = last[1] - before[1];
  const length = Math.hypot(dx, dy) || 1;
  return [dx / length, dy / length];
}

function trimEnd(points: readonly GanttPoint[], by: number): GanttPoint[] {
  const last = points.at(-1);
  if (!last || by <= 0) return [...points];
  const [dx, dy] = endDirection(points);
  return [...points.slice(0, -1), [last[0] - dx * by, last[1] - dy * by]];
}

function arrowPath(tip: GanttPoint, direction: GanttPoint): string {
  const half = ARROW_SIZE * 0.6;
  const [x, y] = tip;
  const [dx, dy] = direction;
  const bx = x - dx * ARROW_SIZE;
  const by = y - dy * ARROW_SIZE;
  return `M${round(x)},${round(y)}L${round(bx - dy * half)},${round(by + dx * half)}L${round(bx + dy * half)},${round(by - dx * half)}Z`;
}

function polylineLength(points: readonly GanttPoint[]): number {
  let total = 0;
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous) total += Math.hypot(point[0] - previous[0], point[1] - previous[1]);
  });
  return total;
}

export function ganttLinkGeometry(ends: GanttLinkEnds, rowHeight: number, dropInto: number): GanttLinkGeometry {
  const route = simplify(ganttLinkPoints(ends, rowHeight, dropInto));
  const tip = route.at(-1) ?? [ends.x1, ends.y1];
  const trimmed = trimEnd(route, ARROW_SIZE * 0.8);
  return {
    d: elbowPath(trimmed),
    arrow: arrowPath(tip, endDirection(route)),
    length: polylineLength(trimmed),
  };
}
