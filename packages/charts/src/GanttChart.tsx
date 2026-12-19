import { RadioGroup } from "@openbot/ui/complex";
import { Check, ChevronLeft, ChevronRight } from "@openbot/ui/icons";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createMemo, createSignal, For, onCleanup, Show, untrack } from "solid-js";
import { createIntro, createMorph, createSpring, lerp, prefersReducedMotion } from "./chart-motion";
import {
  ariaFlag,
  ChartHeader,
  ChartSkeleton,
  ChartTableFallback,
  ChartTooltip,
  sidePlacement,
  type TooltipPlacement,
  type TooltipRow,
  type TooltipState,
} from "./chart-parts";
import { createSeriesState } from "./chart-series";
import { createElementSize } from "./chart-size";
import type { ChartSeries, ChartX } from "./chart-types";
import { ganttEntryDirection, ganttExitDirection, ganttLinkGeometry } from "./gantt-links";
import { type GanttRow, type GanttSegment, type GanttTask, ganttExtent, ganttRows } from "./gantt-rows";
import {
  GANTT_SCALES,
  type GanttRange,
  type GanttScale,
  type GanttTier,
  type GanttView,
  ganttDate,
  ganttDayDate,
  ganttDayOffset,
  ganttHorizon,
  ganttHorizonBuffer,
  ganttIsWeekend,
  ganttPanBounds,
  ganttStartOfDay,
  ganttTierOpacityCss,
  ganttTierTicks,
  ganttView,
  ganttWidth,
  ganttX,
} from "./gantt-time";
import "@openbot/ui/styles/sliding-tabs.css";
import "./gantt-chart.css";

export type { GanttDependencyInput, GanttSegmentInput, GanttTask } from "./gantt-rows";
export type { GanttScale } from "./gantt-time";

export type GanttLinkStyle = "solid" | "dashed" | "none";

export type GanttDeadline = Readonly<{ date: ChartX; label?: string }>;

export type GanttChartProps = Readonly<{
  title: string;
  tasks: readonly GanttTask[];
  groups?: readonly ChartSeries[];
  today?: ChartX;
  focus?: ChartX;
  deadline?: GanttDeadline;
  labelTitle?: string;
  scale?: GanttScale;
  scales?: readonly GanttScale[];
  revealed?: boolean;
  legend?: boolean;
  weekends?: boolean;
  track?: boolean;
  startLabels?: boolean;
  progressLabels?: boolean;
  links?: GanttLinkStyle;
  rowHeight?: number;
  barHeight?: number;
  barRadius?: number;
  labelWidth?: number;
  animate?: boolean;
  loading?: boolean;
  onScaleChange?: (scale: GanttScale) => void;
}>;

type HoverPoint = Readonly<{ row: number; x: number; keyboard: boolean }>;

type ActiveHover = Readonly<{ row: GanttRow; day: number; x: number; segment: GanttSegment | undefined }>;

type AxisTick = Readonly<{ key: string; tier: GanttTier; day: number; label: string }>;

type MonthLabel = Readonly<{ key: string; day: number; next: number; label: string }>;

type GridLine = Readonly<{ key: string; tier: GanttTier; day: number }>;

type WeekendBand = Readonly<{ day: number; length: number }>;

type LinkShape = Readonly<{ key: string; from: number; to: number; d: string; arrow: string }>;

type TableRow = Readonly<{ key: string; task: string; group: string; start: string; end: string; progress: string }>;

type DragState = {
  id: number;
  x: number;
  pan: number;
  moved: boolean;
  samples: { pan: number; time: number }[];
};

const HEADER_HEIGHT = 64;
const FOOTER_HEIGHT = 40;
const ROW_HEIGHT = 44;
const BAR_HEIGHT = 20;
const BAR_RADIUS = 5;
const LABEL_WIDTH = 232;
const LABEL_MIN_WIDTH = 96;
const LABEL_SHARE = 0.32;
const BAR_GAP = 2;
const TRACK_PAD = 3;
const LINK_GAP = 3;
const PAN_PAD_DAYS = 7;
const DRAG_THRESHOLD = 4;
const INERTIA_MS = 260;
const INERTIA_SCALE = 0.8;
const INERTIA_SAMPLE_MS = 100;
const PAN_TWEEN_MS = 450;
const ADJUSTED_DAYS = 0.25;
const FOCUS_LEAD = 0.08;
const HIT_SLOP_PX = 4;
const PILL_CLEARANCE = 80;
const DEADLINE_FLIP_PX = 96;
const MONTH_LABEL_ROOM = 56;
const ROW_STAGGER = 35;
const ROW_STAGGER_LIMIT = 24;
const LINK_STAGGER_LIMIT = 12;
const LOADING_ROWS = 5;
const INTRO_MS = 2600;
const WEEKEND_MIN_PX = 12;
const GRID_MIN_PX: Readonly<Record<GanttTier, number>> = { month: 0, week: 32, day: 28 };

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "short" });
const weekFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric" });
const pillFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
const rangeFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const timeFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const percentFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });

function sameRange(left: GanttRange, right: GanttRange): boolean {
  return left.start === right.start && left.end === right.end;
}

function mixView(from: GanttView, to: GanttView, progress: number): GanttView {
  return {
    t0: lerp(from.t0, to.t0, progress),
    t1: lerp(from.t1, to.t1, progress),
    reveal: lerp(from.reveal, to.reveal, progress),
  };
}

function easeOutQuart(progress: number): number {
  return 1 - (1 - progress) ** 4;
}

function clamp(value: number, range: GanttRange): number {
  return Math.min(range.end, Math.max(range.start, value));
}

function wheelUnit(mode: number, page: number): number {
  if (mode === 1) return 16;
  if (mode === 2) return page;
  return 1;
}

function segmentRange(segment: GanttSegment): string {
  if (segment.timed) return timeFormat.formatRange(segment.start, segment.end);
  return rangeFormat.formatRange(segment.start, segment.end);
}

function rowRange(row: GanttRow): string {
  const first = row.segments[0];
  const last = row.segments.at(-1);
  if (!first || !last) return "";
  if (first.timed || last.timed) return timeFormat.formatRange(first.start, last.end);
  return rangeFormat.formatRange(first.start, last.end);
}

function chevronRotate(direction: -1 | 0 | 1) {
  if (direction === 1) return "180deg";
  if (direction === -1) return "0deg";
  return "calc(var(--gantt-p) * 180deg + 180deg)";
}

function hitSegment(row: GanttRow, day: number, slop: number, minDays: number): GanttSegment | undefined {
  let best: GanttSegment | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const segment of row.segments) {
    const end = Math.max(segment.to, segment.from + minDays);
    if (day < segment.from - slop || day > end + slop) continue;
    const distance = Math.abs(day - (segment.from + end) / 2);
    if (distance < bestDistance) {
      best = segment;
      bestDistance = distance;
    }
  }
  return best;
}

export function GanttChart(props: GanttChartProps) {
  const { t } = useText();
  const [frameSize, measureFrame] = createElementSize();
  const series = createSeriesState(() => props.groups ?? []);
  const [scale, setScale] = createSignal<GanttScale>(() => props.scale ?? "week");
  const [revealed, setRevealed] = createSignal(() => props.revealed ?? false);
  const [hover, setHover] = createSignal<HoverPoint | null>(null);
  const [panning, setPanning] = createSignal(false);
  let panFrame = 0;
  let drag: DragState | null = null;

  const rowHeight = () => props.rowHeight ?? ROW_HEIGHT;
  const barHeight = () => props.barHeight ?? BAR_HEIGHT;
  const linkStyle = () => props.links ?? "solid";
  const scales = createMemo(() => (props.scales && props.scales.length > 0 ? props.scales : GANTT_SCALES));
  const today = createMemo(() => ganttStartOfDay(ganttDate(props.today) ?? new Date()), {
    equals: (left, right) => left.getTime() === right.getTime(),
  });
  const rows = createMemo(() => ganttRows(props.tasks, today()));
  const deadlineDay = createMemo(() => {
    const date = props.deadline ? ganttDate(props.deadline.date) : null;
    return date ? ganttDayOffset(today(), date) : null;
  });
  const extent = createMemo(() => {
    const deadline = deadlineDay();
    return ganttExtent(rows(), deadline === null ? [0] : [0, deadline]);
  });
  const groupColor = (key: string | undefined) => {
    const entry = key === undefined ? undefined : series.all().find((item) => item.key === key);
    return entry?.color ?? "var(--chart-1)";
  };
  const groupLabel = (key: string | undefined) =>
    key === undefined ? undefined : series.all().find((item) => item.key === key)?.label;
  const segmentShown = (segment: GanttSegment) => segment.group === undefined || !series.isHidden(segment.group);

  const labelColumn = createMemo(() => {
    const width = frameSize().width;
    const preferred = props.labelWidth ?? LABEL_WIDTH;
    if (width <= 0) return preferred;
    return Math.min(preferred, Math.max(LABEL_MIN_WIDTH, Math.round(width * LABEL_SHARE)));
  });
  const bodyWidth = createMemo(() => Math.max(0, frameSize().width - labelColumn()));

  const target = createMemo(() => ganttView(scale(), today(), revealed()));
  const focusPan = () => {
    const focus = ganttDate(props.focus);
    if (focus === null) return 0;
    const start = target();
    const lead = (start.t1 - start.t0) * FOCUS_LEAD;
    return ganttDayOffset(today(), ganttStartOfDay(focus)) - lead - start.t0;
  };
  const startPan = untrack(focusPan);
  const [pan, setPan] = createSignal(startPan);
  let panNow = startPan;
  const base = createMorph({
    target,
    trigger: () => [scale(), revealed(), today().getTime()],
    mix: mixView,
    enabled: () => props.animate !== false,
  });
  const pxPerDay = () => bodyWidth() / Math.max(1, base().t1 - base().t0);
  const panBounds = createMemo(() => ganttPanBounds(extent(), base().t0, base().t1, PAN_PAD_DAYS));
  const view = createMemo(() => ({ t0: base().t0 + pan(), t1: base().t1 + pan() }));
  const horizon = createMemo(() => ganttHorizon(view().t0, view().t1, ganttHorizonBuffer(scales())), {
    equals: sameRange,
  });
  const viewAdjusted = () => Math.abs(pan()) >= ADJUSTED_DAYS;
  const panDirection = (): -1 | 0 | 1 => {
    if (view().t0 > ADJUSTED_DAYS) return 1;
    if (view().t1 < 1 - ADJUSTED_DAYS) return -1;
    return 0;
  };

  const writePan = (value: number) => {
    panNow = value;
    setPan(value);
  };
  const stopPanMotion = () => {
    if (panFrame) cancelAnimationFrame(panFrame);
    panFrame = 0;
  };
  onCleanup(stopPanMotion);

  const tweenPan = (to: number) => {
    stopPanMotion();
    const from = panNow;
    if (from === to) return;
    if (props.animate === false || prefersReducedMotion()) {
      writePan(to);
      return;
    }
    const start = performance.now();
    const step = (time: number) => {
      const progress = Math.min(1, (time - start) / PAN_TWEEN_MS);
      writePan(lerp(from, to, easeOutQuart(progress)));
      panFrame = progress < 1 ? requestAnimationFrame(step) : 0;
    };
    panFrame = requestAnimationFrame(step);
  };

  const glidePan = (velocity: number) => {
    stopPanMotion();
    if (props.animate === false || prefersReducedMotion()) return;
    const bounds = panBounds();
    const from = panNow;
    const to = clamp(from + velocity * INERTIA_MS * INERTIA_SCALE, bounds);
    if (Math.abs(to - from) < 0.01) return;
    const start = performance.now();
    const step = (time: number) => {
      const remaining = Math.exp(-(time - start) / INERTIA_MS);
      writePan(to - (to - from) * remaining);
      panFrame = Math.abs(to - from) * remaining > 0.002 ? requestAnimationFrame(step) : 0;
    };
    panFrame = requestAnimationFrame(step);
  };

  const onWheel = (event: WheelEvent) => {
    const horizontal = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
    const vertical = event.shiftKey ? 0 : event.deltaY;
    if (horizontal === 0 || Math.abs(horizontal) <= Math.abs(vertical)) return;
    const perDay = pxPerDay();
    if (perDay <= 0) return;
    event.preventDefault();
    stopPanMotion();
    writePan(clamp(panNow + (horizontal * wheelUnit(event.deltaMode, bodyWidth())) / perDay, panBounds()));
  };

  const pointerRow = (event: PointerEvent) => {
    const bounds = event.currentTarget instanceof HTMLElement ? event.currentTarget.getBoundingClientRect() : null;
    if (!bounds) return null;
    const row = Math.floor((event.clientY - bounds.top) / rowHeight());
    if (row < 0 || row >= rows().length) return null;
    return { row, x: event.clientX - bounds.left, keyboard: false };
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || event.pointerType === "touch") return;
    stopPanMotion();
    drag = { id: event.pointerId, x: event.clientX, pan: panNow, moved: false, samples: [] };
  };

  const onPointerMove = (event: PointerEvent) => {
    if (drag && drag.id === event.pointerId) {
      const dx = event.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) >= DRAG_THRESHOLD) {
        drag.moved = true;
        setPanning(true);
        setHover(null);
        if (event.currentTarget instanceof HTMLElement) event.currentTarget.setPointerCapture(event.pointerId);
      }
      if (drag.moved) {
        const perDay = pxPerDay();
        if (perDay > 0) writePan(clamp(drag.pan - dx / perDay, panBounds()));
        const time = performance.now();
        drag.samples = [
          ...drag.samples.filter((sample) => time - sample.time < INERTIA_SAMPLE_MS),
          { pan: panNow, time },
        ];
        return;
      }
    }
    setHover(pointerRow(event));
  };

  const endDrag = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const finished = drag;
    drag = null;
    if (!finished.moved) return;
    setPanning(false);
    const first = finished.samples[0];
    const last = finished.samples.at(-1);
    if (first && last && last.time > first.time && performance.now() - last.time < INERTIA_SAMPLE_MS) {
      glidePan((last.pan - first.pan) / (last.time - first.time));
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const count = rows().length;
    const perDay = pxPerDay();
    if (count === 0 || perDay <= 0) return;
    const current = hover();
    const row = current?.row ?? 0;
    const day = current ? Math.floor(view().t0 + current.x / perDay) : Math.max(0, Math.ceil(view().t0));
    const move = (nextRow: number, nextDay: number) => {
      event.preventDefault();
      const limited = Math.min(Math.ceil(view().t1) - 1, Math.max(Math.floor(view().t0), nextDay));
      setHover({
        row: Math.min(count - 1, Math.max(0, nextRow)),
        x: (limited + 0.5 - view().t0) * perDay,
        keyboard: true,
      });
    };
    if (event.key === "ArrowDown") move(current ? row + 1 : row, day);
    else if (event.key === "ArrowUp") move(row - 1, day);
    else if (event.key === "ArrowRight") move(row, current ? day + 1 : day);
    else if (event.key === "ArrowLeft") move(row, day - 1);
    else if (event.key === "Escape") setHover(null);
  };

  const onTodayClick = () => {
    if (viewAdjusted()) {
      tweenPan(0);
      return;
    }
    setRevealed(!revealed());
  };

  const scaleLabel = (item: GanttScale) => {
    if (item === "day") return t("chart.gantt.scaleDay");
    if (item === "week") return t("chart.gantt.scaleWeek");
    return t("chart.gantt.scaleMonth");
  };

  const onScaleChange = (value: string) => {
    const next = scales().find((item) => item === value);
    if (!next || next === scale()) return;
    setScale(next);
    tweenPan(0);
    props.onScaleChange?.(next);
  };

  const active = createMemo((): ActiveHover | undefined => {
    const point = hover();
    const perDay = pxPerDay();
    const row = point ? rows()[point.row] : undefined;
    if (!point || !row || perDay <= 0) return undefined;
    const position = view().t0 + point.x / perDay;
    const visible = { ...row, segments: row.segments.filter(segmentShown) };
    const slop = point.keyboard ? 0.5 : HIT_SLOP_PX / perDay;
    return {
      row,
      day: Math.floor(position),
      x: point.x,
      segment: hitSegment(visible, position, slop, HIT_SLOP_PX / perDay),
    };
  });
  const activeRow = () => active()?.row.index ?? -1;
  const activeSegment = () => active()?.segment?.key ?? "";
  const isHovering = () => active() !== undefined;
  const rowDimmed = (index: number) => isHovering() && activeRow() !== index;
  const segmentFaded = (segment: GanttSegment) => segment.group !== undefined && series.isDimmed(segment.group);

  const tip = createMemo(() => {
    const state = active();
    const segment = state?.segment;
    if (!state || !segment) return undefined;
    const x = labelColumn() + state.x;
    const rows: TooltipRow[] = [
      {
        key: "range",
        label: groupLabel(segment.group) ?? state.row.description ?? "",
        color: groupColor(segment.group),
        value: segmentRange(segment),
      },
    ];
    if (segment.progress !== undefined && state.row.progress !== undefined) {
      rows.push({
        key: "progress",
        label: t("chart.gantt.progress"),

        value: percentFormat.format(state.row.progress),
      });
    }
    return {
      x,
      y: HEADER_HEIGHT + (state.row.index + 0.5) * rowHeight(),
      placement: sidePlacement(x, frameSize().width),
      title: state.row.name,
      rows,
    };
  });
  const shownTip = createMemo<
    | Readonly<{ x: number; y: number; placement: TooltipPlacement; title: string; rows: readonly TooltipRow[] }>
    | undefined
  >((previous) => tip() ?? previous);
  const tipActive = () => tip() !== undefined;
  const tooltipX = createSpring(() => shownTip()?.x ?? 0, tipActive);
  const tooltipY = createSpring(() => shownTip()?.y ?? 0, tipActive);
  const bandY = createSpring(() => (active()?.row.index ?? 0) * rowHeight(), isHovering);
  const tooltip = createMemo(
    (): TooltipState => ({
      visible: tipActive() && !panning(),
      x: tooltipX(),
      y: tooltipY(),
      width: frameSize().width,
      placement: shownTip()?.placement ?? "right",
      title: shownTip()?.title ?? "",
      rows: shownTip()?.rows ?? [],
    }),
  );

  const horizonDates = createMemo(() => ({
    start: ganttDayDate(today(), horizon().start),
    end: ganttDayDate(today(), horizon().end),
  }));
  const monthLabels = createMemo((): MonthLabel[] => {
    const { start, end } = horizonDates();
    const first = new Date(start.getFullYear(), start.getMonth(), 1);
    const months = [first, ...ganttTierTicks("month", start, end).filter((date) => date.getTime() !== first.getTime())];
    return months.map((date) => ({
      key: `m${date.getTime()}`,
      day: ganttDayOffset(today(), date),
      next: ganttDayOffset(today(), new Date(date.getFullYear(), date.getMonth() + 1, 1)),
      label: monthFormat.format(date),
    }));
  });
  const bottomTicks = createMemo((): AxisTick[] => {
    const { start, end } = horizonDates();
    const weeks = ganttTierTicks("week", start, end).map((date) => ({
      key: `w${date.getTime()}`,
      tier: "week" as const,
      day: ganttDayOffset(today(), date),
      label: weekFormat.format(date),
    }));
    const days = ganttTierTicks("day", start, end)
      .filter((date) => date.getDay() !== 1)
      .map((date) => ({
        key: `d${date.getTime()}`,
        tier: "day" as const,
        day: ganttDayOffset(today(), date),
        label: dayFormat.format(date),
      }));
    return [...weeks, ...days];
  });
  const gridLines = createMemo((): GridLine[] => {
    const { start, end } = horizonDates();
    const months = new Set(ganttTierTicks("month", start, end).map((date) => ganttDayOffset(today(), date)));
    const weeks = new Set(ganttTierTicks("week", start, end).map((date) => ganttDayOffset(today(), date)));
    return ganttTierTicks("day", start, end).map((date) => {
      const day = ganttDayOffset(today(), date);
      const tier: GanttTier = months.has(day) ? "month" : weeks.has(day) ? "week" : "day";
      return { key: `${tier}${day}`, tier, day };
    });
  });
  const weekendBands = createMemo((): WeekendBand[] => {
    if (props.weekends === false) return [];
    const { start, end } = horizonDates();
    return ganttTierTicks("day", start, end).flatMap((date, index) => {
      if (!ganttIsWeekend(date)) return [];
      if (date.getDay() === 6) return [{ day: ganttDayOffset(today(), date), length: 2 }];
      return index === 0 ? [{ day: ganttDayOffset(today(), date), length: 1 }] : [];
    });
  });

  const links = createMemo((): LinkShape[] => {
    if (linkStyle() === "none") return [];
    const perDay = pxPerDay();
    const origin = view().t0;
    const height = rowHeight();
    const byId = new Map(rows().map((row) => [row.id, row]));
    const px = (day: number) => (day - origin) * perDay;
    return rows().flatMap((row) =>
      row.dependencies.flatMap((dependency, index) => {
        const source = byId.get(dependency.id);
        if (!source || source.from === null || source.to === null || row.from === null || row.to === null) return [];
        const out = ganttExitDirection(dependency.type);
        const into = ganttEntryDirection(dependency.type);
        const geometry = ganttLinkGeometry(
          {
            x0: px(out === 1 ? source.to : source.from) - (out * LINK_GAP) / 2,
            y0: (source.index + 0.5) * height,
            x1: px(into === 1 ? row.from : row.to) + into * (LINK_GAP / 2 - 1),
            y1: (row.index + 0.5) * height,
            type: dependency.type,
          },
          height,
          barHeight() / 2,
        );
        return [{ key: `${source.id}>${row.id}:${index}`, from: source.index, to: row.index, ...geometry }];
      }),
    );
  });
  const linkActive = (link: LinkShape) => isHovering() && (link.from === activeRow() || link.to === activeRow());
  const linkMuted = (link: LinkShape) => isHovering() && !linkActive(link);

  const tableRows = createMemo(
    (): TableRow[] =>
      rows().flatMap((row) => {
        const progress = row.progress === undefined ? "" : percentFormat.format(row.progress);
        if (row.segments.length === 0) {
          return [{ key: row.id, task: row.name, group: groupLabel(row.group) ?? "", start: "", end: "", progress }];
        }
        return row.segments.map((segment) => ({
          key: segment.key,
          task: row.name,
          group: groupLabel(segment.group) ?? "",
          start: segment.timed ? timeFormat.format(segment.start) : rangeFormat.format(segment.start),
          end: segment.timed ? timeFormat.format(segment.end) : rangeFormat.format(segment.end),
          progress,
        }));
      }),
    { lazy: true },
  );

  const intro = createIntro(() => frameSize().width > 0 && props.loading !== true, INTRO_MS);
  const entering = () => props.animate !== false && intro();
  const showToggle = () => scales().length > 1;
  const legend = () => props.legend ?? (props.groups?.length ?? 0) > 1;
  const hoverDay = () => active()?.day ?? 0;
  const nearPill = (day: number) => isHovering() && Math.abs(day - hoverDay()) * pxPerDay() < PILL_CLEARANCE;
  const deadlineFlipped = () => {
    const day = deadlineDay();
    if (day === null) return false;
    return (day - view().t0) * pxPerDay() > bodyWidth() - DEADLINE_FLIP_PX;
  };
  const todayLabel = () => {
    if (viewAdjusted()) return t("chart.gantt.backToToday");
    return revealed() ? t("chart.gantt.hideEarlier") : t("chart.gantt.showEarlier");
  };
  const loadingHeight = () => `${HEADER_HEIGHT + FOOTER_HEIGHT + LOADING_ROWS * rowHeight()}px`;

  const rootStyle = createMemo(
    (): JSX.CSSProperties => ({
      "--gantt-t0": `${view().t0}`,
      "--gantt-t1": `${view().t1}`,
      "--gantt-p": `${base().reveal}`,
      "--gantt-w": `${bodyWidth()}`,
      "--gantt-label": `${labelColumn()}px`,
      "--gantt-header": `${HEADER_HEIGHT}px`,
      "--gantt-footer": `${FOOTER_HEIGHT}px`,
      "--gantt-row": `${rowHeight()}px`,
      "--gantt-bar": `${barHeight()}px`,
      "--gantt-radius": `${props.barRadius ?? BAR_RADIUS}px`,
      "--gantt-track-pad": `${TRACK_PAD}px`,
    }),
  );

  return (
    <figure
      class={["openbot-chart openbot-chart-gantt", { "is-entering": entering(), "is-panning": panning() }]}
      style={rootStyle()}
      aria-busy={ariaFlag(props.loading === true)}
    >
      <div class="openbot-chart-gantt-toolbar">
        <Show when={showToggle()}>
          <RadioGroup.Root
            class="ui-sliding-tabs"
            orientation="horizontal"
            aria-label={t("chart.gantt.scale")}
            value={scale()}
            onChange={onScaleChange}
          >
            <For each={scales()}>
              {(item) => (
                <RadioGroup.Item class="openbot-chart-gantt-scale" value={item}>
                  <RadioGroup.ItemInput aria-label={scaleLabel(item)} />
                  <RadioGroup.ItemControl class="ui-sliding-tabs-trigger" aria-hidden="true">
                    {scaleLabel(item)}
                  </RadioGroup.ItemControl>
                </RadioGroup.Item>
              )}
            </For>
          </RadioGroup.Root>
        </Show>
        <ChartHeader legend={legend()} series={series} />
      </div>
      <div
        ref={(element) => {
          measureFrame(element);
          element.addEventListener("wheel", onWheel, { passive: false });
        }}
        class="openbot-chart-gantt-frame"
      >
        <Show
          when={props.loading !== true}
          fallback={
            <div class="openbot-chart-gantt-loading" style={{ height: loadingHeight() }}>
              <ChartSkeleton kind="bars-horizontal" />
            </div>
          }
        >
          <div class="openbot-chart-gantt-corner" aria-hidden="true">
            {props.labelTitle ?? t("chart.gantt.task")}
          </div>
          <div class="openbot-chart-gantt-header">
            <div class="openbot-chart-gantt-axis-top" aria-hidden="true">
              <For each={monthLabels()} keyed={false}>
                {(tick, index) => (
                  <span
                    class="openbot-chart-gantt-month"
                    style={{
                      left: `min(max(${ganttX(tick().day)}, 0px), calc(${ganttX(tick().next)} - ${MONTH_LABEL_ROOM}px))`,
                      "--gantt-delay": `${300 + index * 80}ms`,
                    }}
                  >
                    {tick().label}
                  </span>
                )}
              </For>
            </div>
            <button type="button" class="openbot-chart-gantt-today" aria-label={todayLabel()} onClick={onTodayClick}>
              <span class="openbot-chart-gantt-today-chevron" style={{ rotate: chevronRotate(panDirection()) }}>
                <ChevronRight aria-hidden="true" />
              </span>
              <span>{t("chart.gantt.today")}</span>
              <span class="openbot-chart-gantt-today-date">{weekFormat.format(today())}</span>
            </button>
          </div>
          <div class="openbot-chart-gantt-labels" aria-hidden="true">
            <For each={rows()} keyed={false}>
              {(row) => (
                <div
                  class={["openbot-chart-gantt-label", { "is-dimmed": rowDimmed(row().index) }]}
                  style={{ "--gantt-delay": `${100 + Math.min(row().index, ROW_STAGGER_LIMIT) * ROW_STAGGER}ms` }}
                >
                  <span class="openbot-chart-gantt-label-name">{row().name}</span>
                  <Show when={row().description}>
                    {(description) => <span class="openbot-chart-gantt-label-detail">{description()}</span>}
                  </Show>
                </div>
              )}
            </For>
          </div>
          <div
            class="openbot-chart-gantt-body"
            style={{ height: `${rows().length * rowHeight()}px` }}
            role="img"
            aria-label={props.title}
            tabindex="0"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={() => {
              if (!drag) setHover(null);
            }}
            onBlur={() => setHover(null)}
            onKeyDown={onKeyDown}
          >
            <div
              class={["openbot-chart-gantt-band", { "is-visible": isHovering() }]}
              style={{ transform: `translateY(${bandY()}px)` }}
            />
            <div class="openbot-chart-gantt-weekends" style={{ opacity: ganttTierOpacityCss("day", WEEKEND_MIN_PX) }}>
              <For each={weekendBands()} keyed={false}>
                {(band) => (
                  <span
                    class="openbot-chart-gantt-weekend"
                    style={{ left: ganttX(band().day), width: ganttWidth(band().length) }}
                  />
                )}
              </For>
            </div>
            <div class="openbot-chart-gantt-grid">
              <For each={gridLines()} keyed={false}>
                {(line) => (
                  <span
                    class={["openbot-chart-gantt-line", `is-${line().tier}`]}
                    style={{
                      left: ganttX(line().day),
                      opacity: ganttTierOpacityCss(line().tier, GRID_MIN_PX[line().tier]),
                    }}
                  />
                )}
              </For>
            </div>
            <Show when={deadlineDay() !== null}>
              <div class="openbot-chart-gantt-deadline">
                <span class="openbot-chart-gantt-deadline-region" style={{ left: ganttX(deadlineDay() ?? 0) }} />
                <span class="openbot-chart-gantt-deadline-line" style={{ left: ganttX(deadlineDay() ?? 0) }} />
                <Show when={props.deadline?.label}>
                  {(label) => (
                    <span
                      class={["openbot-chart-gantt-deadline-label", { "is-flipped": deadlineFlipped() }]}
                      style={{ left: ganttX(deadlineDay() ?? 0) }}
                    >
                      {label()}
                    </span>
                  )}
                </Show>
              </div>
            </Show>
            <For each={rows()} keyed={false}>
              {(row) => (
                <div
                  class={["openbot-chart-gantt-row", { "is-dimmed": rowDimmed(row().index) }]}
                  style={{
                    top: `${row().index * rowHeight()}px`,
                    "--gantt-delay": `${150 + Math.min(row().index, ROW_STAGGER_LIMIT) * ROW_STAGGER}ms`,
                  }}
                >
                  <Show when={props.track !== false && row().from !== null && row().to !== null}>
                    <span
                      class="openbot-chart-gantt-track"
                      style={{
                        left: `calc(${ganttX(row().from ?? 0)} + ${BAR_GAP / 2 - TRACK_PAD}px)`,
                        width: ganttWidth((row().to ?? 0) - (row().from ?? 0), TRACK_PAD * 2 - BAR_GAP),
                      }}
                    />
                  </Show>
                  <div class="openbot-chart-gantt-row-content">
                    <Show when={props.startLabels && row().segments[0]}>
                      {(first) => (
                        <span
                          class="openbot-chart-gantt-start"
                          style={{
                            left: ganttX(first().from),
                            opacity: `clamp(0, calc((var(--gantt-t1) - ${first().from}) * 2), 1)`,
                          }}
                        >
                          {rangeFormat.format(first().start)}
                        </span>
                      )}
                    </Show>
                    <For each={row().segments.filter(segmentShown)} keyed={false}>
                      {(segment) => (
                        <span
                          class={[
                            "openbot-chart-gantt-bar",
                            {
                              "is-partial": segment().progress !== undefined && (segment().progress ?? 0) < 1,
                              "is-hovered": activeSegment() === segment().key,
                              "is-faded": segmentFaded(segment()),
                            },
                          ]}
                          style={{
                            left: `calc(${ganttX(segment().from)} + ${segment().timed ? 0 : BAR_GAP / 2}px)`,
                            width: `max(${HIT_SLOP_PX}px, ${ganttWidth(segment().to - segment().from, segment().timed ? 0 : -BAR_GAP)})`,
                            background: groupColor(segment().group),
                            "--openbot-chart-gantt-progress": `${(segment().progress ?? 1) * 100}%`,
                          }}
                        >
                          <Show when={(segment().progress ?? 0) > 0 && (segment().progress ?? 1) < 1}>
                            <span class="openbot-chart-gantt-progress-edge" />
                          </Show>
                        </span>
                      )}
                    </For>
                    <Show when={props.progressLabels && row().progress !== undefined && row().to !== null}>
                      <span
                        class="openbot-chart-gantt-progress-label"
                        style={{
                          left: ganttX(row().to ?? 0),
                          opacity: `clamp(0, calc((${row().to ?? 0} - var(--gantt-t0)) * 2), 1)`,
                        }}
                      >
                        <Show when={row().progress === 1} fallback={percentFormat.format(row().progress ?? 0)}>
                          <Check aria-hidden="true" />
                        </Show>
                      </span>
                    </Show>
                  </div>
                  <Show when={row().from !== null && row().to !== null}>
                    <span
                      class="openbot-chart-gantt-offview is-before"
                      style={{ opacity: `clamp(0, calc((var(--gantt-t0) - ${row().to ?? 0}) * 2 + 1), 1)` }}
                    >
                      <ChevronLeft aria-hidden="true" />
                      {rowRange(row())}
                    </span>
                    <span
                      class="openbot-chart-gantt-offview is-after"
                      style={{ opacity: `clamp(0, calc((${row().from ?? 0} - var(--gantt-t1)) * 2 + 1), 1)` }}
                    >
                      {rowRange(row())}
                      <ChevronRight aria-hidden="true" />
                    </span>
                  </Show>
                </div>
              )}
            </For>
            <Show when={links().length > 0}>
              <svg
                class={["openbot-chart-gantt-links", `is-${linkStyle()}`]}
                width={bodyWidth()}
                height={rows().length * rowHeight()}
                aria-hidden="true"
              >
                <For each={links()} keyed={false}>
                  {(link, index) => (
                    <g
                      class={[
                        "openbot-chart-gantt-link",
                        { "is-active": linkActive(link()), "is-muted": linkMuted(link()) },
                      ]}
                      style={{ "--gantt-delay": `${900 + Math.min(index, LINK_STAGGER_LIMIT) * 50}ms` }}
                    >
                      <Show
                        when={linkStyle() === "solid"}
                        fallback={<path class="openbot-chart-gantt-link-path" d={link().d} />}
                      >
                        <path class="openbot-chart-gantt-link-path" d={link().d} pathLength="1" />
                      </Show>
                      <path class="openbot-chart-gantt-link-arrow" d={link().arrow} />
                    </g>
                  )}
                </For>
              </svg>
            </Show>
            <span
              class={["openbot-chart-gantt-crosshair", { "is-visible": isHovering() && !panning() }]}
              style={{ left: ganttX(hoverDay() + 0.5) }}
            />
          </div>
          <div class="openbot-chart-gantt-footer-corner" aria-hidden="true" />
          <div class="openbot-chart-gantt-footer" aria-hidden="true">
            <div class="openbot-chart-gantt-axis-bottom">
              <For each={bottomTicks()} keyed={false}>
                {(tick) => (
                  <span
                    class={["openbot-chart-gantt-tick", `is-${tick().tier}`]}
                    style={{ left: ganttX(tick().day + 0.5), opacity: ganttTierOpacityCss(tick().tier) }}
                  >
                    <span class={["openbot-chart-gantt-tick-label", { "is-hidden": nearPill(tick().day) }]}>
                      {tick().label}
                    </span>
                  </span>
                )}
              </For>
            </div>
            <span
              class={["openbot-chart-x-pill openbot-chart-gantt-pill", { "is-visible": isHovering() && !panning() }]}
              style={{ left: ganttX(hoverDay() + 0.5) }}
            >
              {pillFormat.format(ganttDayDate(today(), hoverDay()))}
            </span>
          </div>
          <div class="openbot-chart-gantt-overlay" aria-hidden="true">
            <span class="openbot-chart-gantt-today-line" style={{ left: ganttX(0) }} />
          </div>
          <ChartTooltip state={tooltip()} />
        </Show>
      </div>
      <ChartTableFallback>
        <table class="openbot-chart-sr-only">
          <caption>{props.title}</caption>
          <thead>
            <tr>
              <th scope="col">{props.labelTitle ?? t("chart.gantt.task")}</th>
              <th scope="col">{t("chart.gantt.group")}</th>
              <th scope="col">{t("chart.gantt.start")}</th>
              <th scope="col">{t("chart.gantt.end")}</th>
              <th scope="col">{t("chart.gantt.progress")}</th>
            </tr>
          </thead>
          <tbody>
            <For each={tableRows()} keyed={false}>
              {(row) => (
                <tr>
                  <th scope="row">{row().task}</th>
                  <td>{row().group}</td>
                  <td>{row().start}</td>
                  <td>{row().end}</td>
                  <td>{row().progress}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </ChartTableFallback>
    </figure>
  );
}
