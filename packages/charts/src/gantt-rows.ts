import type { ChartX } from "./chart-types";
import type { GanttLinkType } from "./gantt-links";
import { type GanttRange, ganttDate, ganttDayValue, ganttIsDateOnly } from "./gantt-time";

export type GanttDependencyInput = string | Readonly<{ id: string; type?: GanttLinkType }>;

export type GanttSegmentInput = Readonly<{ start: ChartX; end?: ChartX | undefined; group?: string | undefined }>;

export type GanttTask = Readonly<{
  id: string;
  name: string;
  description?: string;
  start?: ChartX;
  end?: ChartX;
  group?: string;
  progress?: number;
  segments?: readonly GanttSegmentInput[];
  dependencies?: readonly GanttDependencyInput[];
}>;

export type GanttSegment = Readonly<{
  key: string;
  row: number;
  from: number;
  to: number;
  start: Date;
  end: Date;
  timed: boolean;
  group: string | undefined;
  progress: number | undefined;
}>;

type GanttDependency = Readonly<{ id: string; type: GanttLinkType }>;

export type GanttRow = Readonly<{
  id: string;
  index: number;
  name: string;
  description: string | undefined;
  group: string | undefined;
  progress: number | undefined;
  segments: readonly GanttSegment[];
  dependencies: readonly GanttDependency[];
  from: number | null;
  to: number | null;
}>;

const MIN_TIMED_DAYS = 1 / 288;

function clampProgress(value: number | undefined): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;
  return Math.min(1, Math.max(0, value));
}

function endValue(today: Date, start: number, startInput: ChartX, endInput: ChartX | undefined): number {
  const timed = !ganttIsDateOnly(startInput);
  if (endInput === undefined) return start + (timed ? MIN_TIMED_DAYS : 1);
  const end = ganttDate(endInput);
  if (!end) return start + (timed ? MIN_TIMED_DAYS : 1);
  const value = ganttIsDateOnly(endInput) ? ganttDayValue(today, end) + 1 : ganttDayValue(today, end);
  return Math.max(value, start + MIN_TIMED_DAYS);
}

function dayToDate(today: Date, value: number): Date {
  return new Date(today.getTime() + value * 86_400_000);
}

function toSegments(task: GanttTask, row: number, today: Date): Omit<GanttSegment, "progress">[] {
  const inputs: GanttSegmentInput[] =
    task.segments && task.segments.length > 0
      ? [...task.segments]
      : task.start === undefined
        ? []
        : [{ start: task.start, end: task.end, group: task.group }];
  return inputs.flatMap((input, index) => {
    const start = ganttDate(input.start);
    if (!start) return [];
    const from = ganttDayValue(today, start);
    const to = endValue(today, from, input.start, input.end);
    const timed = !ganttIsDateOnly(input.start);
    const end = timed ? dayToDate(today, to) : (ganttDate(input.end) ?? start);
    return [{ key: `${task.id}:${index}`, row, from, to, start, end, timed, group: input.group ?? task.group }];
  });
}

function toDependency(input: GanttDependencyInput): GanttDependency {
  if (typeof input === "string") return { id: input, type: "FS" };
  return { id: input.id, type: input.type ?? "FS" };
}

export function ganttRows(tasks: readonly GanttTask[], today: Date): GanttRow[] {
  return tasks.map((task, index) => {
    const segments = toSegments(task, index, today);
    const from = segments.length > 0 ? Math.min(...segments.map((segment) => segment.from)) : null;
    const to = segments.length > 0 ? Math.max(...segments.map((segment) => segment.to)) : null;
    const progress = clampProgress(task.progress);
    const edge = progress === undefined || from === null || to === null ? null : from + progress * (to - from);
    return {
      id: task.id,
      index,
      name: task.name,
      description: task.description,
      group: task.group,
      progress,
      segments: segments.map((segment) => ({
        ...segment,
        progress:
          edge === null
            ? undefined
            : Math.min(1, Math.max(0, (edge - segment.from) / Math.max(segment.to - segment.from, MIN_TIMED_DAYS))),
      })),
      dependencies: (task.dependencies ?? []).map(toDependency),
      from,
      to,
    };
  });
}

export function ganttExtent(rows: readonly GanttRow[], extra: readonly number[]): GanttRange | null {
  const values = [...rows.flatMap((row) => (row.from === null || row.to === null ? [] : [row.from, row.to])), ...extra];
  if (values.length === 0) return null;
  return { start: Math.min(...values), end: Math.max(...values) };
}
