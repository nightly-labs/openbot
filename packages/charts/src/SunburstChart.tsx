import { Button } from "@openbot/ui/button";
import { ChevronRight } from "@openbot/ui/icons";
import { useText } from "@openbot/ui/text";
import { type HierarchyRectangularNode, hierarchy, partition } from "d3-hierarchy";
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { formatValue as defaultFormatValue } from "./chart-format";
import { cubicBezier, lerp, prefersReducedMotion, REVEAL_EASE } from "./chart-motion";
import { ariaFlag, ChartSkeleton, seriesColor } from "./chart-parts";
import { createElementSize } from "./chart-size";
import type { ChartValueFormat } from "./chart-types";
import "./flow-charts.css";

const TOP = -Math.PI / 2;
const TWO_PI = 2 * Math.PI;
const ROOT_ID = "root";
const DEFAULT_SIZE = 520;
const DEFAULT_HOVER_POP = 8;
const DRILL_CENTER_SCALE = 0.65;
const DRILL_CENTER_DEPTH_SHRINK = 0.08;
const HOVER_GROW_RING_BUDGET = 0.28;
const HOVER_GROW_SEGMENT_CAP = 0.1;
const ENTER_SECONDS = 1.1;
const RING_STAGGER = 0.12;
const SEGMENT_STAGGER = 0.08;
const LABEL_START = 0.85;
const LABEL_SECONDS = 0.2;
const ZOOM_MS = 750;
const GROW_MS = 420;
const MIN_LABEL_ARC = 26;
const MIN_LABEL_THICKNESS = 16;
const LABEL_FONT = "600 11px";
const LABEL_PADDING = 6;
const LABEL_CHARACTER_WIDTH = 6;
const OPACITY_STEP = 0.15;
const OPACITY_FLOOR = 0.45;
const TRAIL_SEPARATOR = "  ›  ";

const zoomEase = cubicBezier(0.22, 1, 0.36, 1);
const shareFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

export type SunburstNode = Readonly<{
  name: string;
  value?: number;
  color?: string;
  children?: readonly SunburstNode[];
}>;

export type SunburstChartProps = Readonly<{
  data: SunburstNode;
  title: string;
  size?: number;
  hoverPop?: number;
  labels?: boolean;
  breadcrumb?: boolean;
  details?: boolean;
  valueLabel?: string;
  animate?: boolean;
  loading?: boolean;
  formatValue?: ChartValueFormat;
}>;

type Arc = Readonly<{
  id: string;
  name: string;
  depth: number;
  value: number;
  color: string;
  hasChildren: boolean;
  trail: readonly string[];
  ancestors: readonly string[];
  a0: number;
  a1: number;
  delay: number;
}>;

type Focus = Readonly<{
  id: string;
  name: string;
  depth: number;
  parentId: string | null;
  color: string;
  value: number;
  a0: number;
  a1: number;
}>;

type Layout = Readonly<{
  arcs: readonly Arc[];
  focusById: ReadonlyMap<string, Focus>;
  root: Focus;
  maxDepth: number;
  total: number;
  maxDelay: number;
}>;

type Geometry = Readonly<{ a0: number; a1: number; innerR: number; outerR: number }>;

type Shape = Readonly<{ base: Geometry; visual: Geometry }>;

type Label = Readonly<{ id: string; name: string; x: number; y: number; rotate: number }>;

type Crumb = Readonly<{ id: string; label: string; current: boolean }>;

export function SunburstChart(props: SunburstChartProps) {
  const { t } = useText();
  const [box, measure] = createElementSize();
  let plotElement: HTMLElement | undefined;
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const hoverPop = () => props.hoverPop ?? DEFAULT_HOVER_POP;
  const instant = () => props.animate === false || prefersReducedMotion();
  const layout = createMemo(() => buildLayout(props.data));
  const side = () => Math.min(box().width, box().height);
  const radius = () => {
    const full = side() / 2;
    return Math.max(8, full - growPadding(layout().maxDepth, side(), hoverPop()));
  };

  const [focusId, setFocusId] = createSignal(ROOT_ID);
  const [previousFocusId, setPreviousFocusId] = createSignal(ROOT_ID);
  const [zoomProgress, setZoomProgress] = createSignal(1);
  const [hoveredId, setHoveredId] = createSignal<string | null>(null);
  const [centerHovered, setCenterHovered] = createSignal(false);
  const [grow, setGrow] = createSignal<ReadonlyMap<string, number>>(new Map());
  const [elapsed, setElapsed] = createSignal(0);
  let growNow: ReadonlyMap<string, number> = new Map();
  let stopZoom = () => {};
  let stopGrow = () => {};
  let stopEnter = () => {};

  const focus = createMemo(() => layout().focusById.get(focusId()) ?? layout().root);
  const previousFocus = createMemo(() => layout().focusById.get(previousFocusId()) ?? focus());
  const hovered = createMemo(() => {
    const id = hoveredId();
    return id === null ? null : (layout().arcs.find((arc) => arc.id === id) ?? null);
  });

  const setGrowNow = (next: ReadonlyMap<string, number>) => {
    growNow = next;
    setGrow(next);
  };

  const zoomTo = (nextId: string) => {
    const current = focus();
    if (nextId === current.id || !layout().focusById.has(nextId)) return;
    setHoveredId(null);
    setCenterHovered(false);
    stopGrow();
    setGrowNow(new Map());
    stopZoom();
    setPreviousFocusId(current.id);
    setFocusId(nextId);
    if (instant()) {
      setZoomProgress(1);
      setPreviousFocusId(nextId);
      return;
    }
    setZoomProgress(0);
    stopZoom = tween(ZOOM_MS, zoomEase, setZoomProgress, () => setPreviousFocusId(nextId));
  };

  const zoomOut = () => {
    const parent = focus().parentId;
    if (parent !== null) zoomTo(parent);
  };

  const growTargets = createMemo((): ReadonlyMap<string, number> => {
    const arc = hovered();
    if (!arc) return new Map();
    return hoverGrowTargets(layout(), arc, focus(), radius(), hoverPop());
  });

  createEffect(
    () => ({ targets: growTargets(), jump: instant() }),
    ({ targets, jump }) => {
      stopGrow();
      if (jump) {
        setGrowNow(targets);
        return;
      }
      const starts = growNow;
      const ids = new Set([...starts.keys(), ...targets.keys()]);
      stopGrow = tween(GROW_MS, zoomEase, (progress) => {
        const next = new Map<string, number>();
        for (const id of ids) {
          const value = lerp(starts.get(id) ?? 0, targets.get(id) ?? 0, progress);
          if (value > 0.01) next.set(id, value);
        }
        setGrowNow(next);
      });
    },
  );

  const ready = () => side() > 0 && layout().arcs.length > 0 && props.loading !== true;

  createEffect(
    () => ({
      isReady: ready(),
      jump: instant(),
      total: (layout().maxDelay + ENTER_SECONDS * LABEL_START + LABEL_SECONDS) * 1000,
    }),
    ({ isReady, jump, total }) => {
      if (!isReady) return;
      stopEnter();
      if (jump) {
        setElapsed(Number.POSITIVE_INFINITY);
        return;
      }
      stopEnter = tween(
        total,
        (progress) => progress,
        (progress) => setElapsed((progress * total) / 1000),
      );
    },
  );

  onCleanup(() => {
    stopZoom();
    stopGrow();
    stopEnter();
  });

  const shapes = createMemo((): ReadonlyMap<string, Shape> => {
    const current = focus();
    const previous = previousFocus();
    const { maxDepth } = layout();
    const r = radius();
    const progress = zoomProgress();
    const growth = grow();
    const growFor = (id: string) => growth.get(id) ?? 0;
    const cap = maxHoverThickness(maxDepth, r, hoverPop());
    const result = new Map<string, Shape>();
    for (const arc of layout().arcs) {
      const base = transitionGeometry(arc, previous, current, maxDepth, r, progress);
      if (base) result.set(arc.id, { base, visual: applyHoverGrow(base, arc, growFor, cap) });
    }
    return result;
  });

  const isRelated = (arc: Arc) => {
    const target = hovered();
    if (!target) return true;
    return isWithin(arc, target.id) || target.ancestors.includes(arc.id);
  };

  const drawOrder = createMemo(() =>
    [...layout().arcs].sort((left, right) => right.depth - left.depth || right.delay - left.delay),
  );

  const visibleArcs = createMemo(() => layout().arcs.filter((arc) => geometryFor(arc, focus(), 1, 1) !== null));

  const enterProgress = (arc: Arc) => REVEAL_EASE(localProgress(elapsed(), arc.delay, ENTER_SECONDS));
  const labelOpacity = () => localProgress(elapsed(), layout().maxDelay + ENTER_SECONDS * LABEL_START, LABEL_SECONDS);

  const labels = createMemo((): readonly Label[] => {
    if (props.labels === false) return [];
    const measureLabel = labelMeasurer(plotElement);
    return layout().arcs.flatMap((arc): Label[] => {
      const shape = shapes().get(arc.id);
      if (!shape || !isRelated(arc)) return [];
      const geometry = shape.visual;
      const middleRadius = (geometry.innerR + geometry.outerR) / 2;
      if ((geometry.a1 - geometry.a0) * middleRadius < MIN_LABEL_ARC) return [];
      if (geometry.outerR - geometry.innerR < MIN_LABEL_THICKNESS) return [];
      if (measureLabel(arc.name) + LABEL_PADDING > geometry.outerR - geometry.innerR) return [];
      const middle = (geometry.a0 + geometry.a1) / 2;
      return [
        {
          id: arc.id,
          name: arc.name,
          x: Math.sin(middle) * middleRadius,
          y: -Math.cos(middle) * middleRadius,
          rotate: uprightDegrees(middle),
        },
      ];
    });
  });

  const centerRadius = createMemo(() => {
    const { maxDepth } = layout();
    const current = ringOptions(focus().depth, maxDepth, radius()).centerR;
    const previous = ringOptions(previousFocus().depth, maxDepth, radius()).centerR;
    return lerp(previous, current, zoomProgress());
  });

  const crumbs = createMemo((): readonly Crumb[] => {
    const chain: Focus[] = [];
    let cursor: Focus | undefined = focus();
    while (cursor) {
      chain.unshift(cursor);
      cursor = cursor.parentId === null ? undefined : layout().focusById.get(cursor.parentId);
    }
    return chain.map((entry, index) => ({ id: entry.id, label: entry.name, current: index === chain.length - 1 }));
  });

  const details = createMemo(() => {
    const arc = hovered();
    const total = layout().total;
    const name = arc ? arc.trail.join(TRAIL_SEPARATOR) : focus().name;
    const value = arc ? arc.value : focus().value;
    return { name, value: formatValue(value), share: shareFormat.format(total > 0 ? value / total : 0) };
  });

  const moveHover = (step: number) => {
    const arcs = visibleArcs();
    if (arcs.length === 0) return;
    const current = arcs.findIndex((arc) => arc.id === hoveredId());
    const next = current < 0 ? (step > 0 ? 0 : arcs.length - 1) : (current + step + arcs.length) % arcs.length;
    setHoveredId(arcs[next]?.id ?? null);
  };

  const onPlotClick = () => {
    const arc = hovered();
    if (arc?.hasChildren) zoomTo(arc.id);
    else if (centerHovered()) zoomOut();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const arc = hovered();
    if (event.key === "ArrowRight" || event.key === "ArrowDown") moveHover(1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") moveHover(-1);
    else if ((event.key === "Enter" || event.key === " ") && arc?.hasChildren) zoomTo(arc.id);
    else if (event.key === "Escape" && arc) setHoveredId(null);
    else if (event.key === "Escape" || event.key === "Backspace") zoomOut();
    else return;
    event.preventDefault();
  };

  return (
    <figure class="openbot-chart openbot-chart-sunburst" aria-busy={ariaFlag(props.loading === true)}>
      <Show when={props.breadcrumb !== false && props.loading !== true}>
        <nav class="openbot-chart-sunburst-crumbs" aria-label={t("chart.sunburst.path")}>
          <For each={crumbs()} keyed={false}>
            {(crumb, index) => (
              <>
                <Show when={index > 0}>
                  <ChevronRight class="openbot-chart-sunburst-crumb-separator" aria-hidden="true" />
                </Show>
                <Show
                  when={!crumb().current}
                  fallback={
                    <span class="openbot-chart-sunburst-crumb-current" aria-current="page">
                      {crumb().label}
                    </span>
                  }
                >
                  <Button variant="ghost" size="xs" onClick={() => zoomTo(crumb().id)}>
                    {crumb().label}
                  </Button>
                </Show>
              </>
            )}
          </For>
        </nav>
      </Show>
      <div
        ref={(element) => {
          plotElement = element;
          measure(element);
        }}
        class="openbot-chart-plot openbot-chart-sunburst-plot"
        style={{ "max-width": `${props.size ?? DEFAULT_SIZE}px` }}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onKeyDown={onKeyDown}
        onBlur={() => setHoveredId(null)}
        onClick={onPlotClick}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="ring" />}>
          <Show when={ready()}>
            <svg
              class={["openbot-chart-svg", { "openbot-chart-sunburst-intro": props.animate !== false }]}
              width={box().width}
              height={box().height}
              viewBox={`${-box().width / 2} ${-box().height / 2} ${box().width} ${box().height}`}
              aria-hidden="true"
              onPointerLeave={() => {
                setHoveredId(null);
                setCenterHovered(false);
              }}
            >
              <For each={drawOrder()} keyed={false}>
                {(arc) => {
                  const shape = () => shapes().get(arc().id);
                  const progress = () => enterProgress(arc());
                  const relative = () => arc().depth - focus().depth;
                  return (
                    <Show when={shape()}>
                      {(current) => (
                        <g
                          class={[
                            "openbot-chart-sunburst-segment",
                            { "is-dimmed": !isRelated(arc()), "is-zoomable": arc().hasChildren },
                          ]}
                          transform={progress() < 1 ? `scale(${progress()})` : undefined}
                          onPointerEnter={() => {
                            setCenterHovered(false);
                            setHoveredId(arc().id);
                          }}
                        >
                          <path class="openbot-chart-sunburst-hit" d={arcPath(current().base, progress())} />
                          <path
                            class="openbot-chart-sunburst-arc"
                            d={arcPath(current().visual, progress())}
                            fill={arc().color}
                            fill-opacity={opacityForDepth(relative())}
                          />
                        </g>
                      )}
                    </Show>
                  );
                }}
              </For>
              <Show when={centerRadius() > 1}>
                <circle
                  class={["openbot-chart-sunburst-center", { "is-zoomable": focus().parentId !== null }]}
                  r={Math.max(0, centerRadius() - 2)}
                  fill={focus().color}
                  onPointerEnter={() => {
                    setHoveredId(null);
                    setCenterHovered(true);
                  }}
                  onPointerLeave={() => setCenterHovered(false)}
                />
              </Show>
              <g class="openbot-chart-sunburst-labels" style={{ opacity: labelOpacity() }}>
                <For each={labels()} keyed={false}>
                  {(label) => (
                    <text
                      class="openbot-chart-sunburst-label"
                      x={label().x}
                      y={label().y}
                      text-anchor="middle"
                      dominant-baseline="middle"
                      transform={`rotate(${label().rotate} ${label().x} ${label().y})`}
                    >
                      {label().name}
                    </text>
                  )}
                </For>
              </g>
            </svg>
          </Show>
        </Show>
      </div>
      <Show when={props.details !== false && props.loading !== true}>
        <div class="openbot-chart-sunburst-details" aria-live="polite">
          <span class="openbot-chart-sunburst-details-name">{details().name}</span>
          <span class="openbot-chart-sunburst-details-value">{details().value}</span>
          <span>{details().share}</span>
        </div>
      </Show>
      <SunburstDataTable
        title={props.title}
        arcs={layout().arcs}
        total={layout().total}
        valueLabel={props.valueLabel ?? t("chart.flow.value")}
        formatValue={formatValue}
      />
    </figure>
  );
}

function SunburstDataTable(props: {
  title: string;
  arcs: readonly Arc[];
  total: number;
  valueLabel: string;
  formatValue: ChartValueFormat;
}) {
  const { t } = useText();
  return (
    <div class="openbot-chart-sr-only">
      <table>
        <caption>{props.title}</caption>
        <thead>
          <tr>
            <th scope="col">{t("chart.sunburst.segment")}</th>
            <th scope="col">{props.valueLabel}</th>
            <th scope="col">{t("chart.sunburst.share")}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.arcs} keyed={false}>
            {(arc) => (
              <tr>
                <th scope="row">{arc().trail.join(TRAIL_SEPARATOR)}</th>
                <td>{props.formatValue(arc().value)}</td>
                <td>{shareFormat.format(props.total > 0 ? arc().value / props.total : 0)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

function buildLayout(data: SunburstNode): Layout {
  const root = partition<SunburstNode>()(
    hierarchy<SunburstNode>(data, (node) => node.children).sum((node) =>
      node.children?.length ? 0 : Math.max(0, node.value ?? 0),
    ),
  );
  const ids = new Map<HierarchyRectangularNode<SunburstNode>, string>();
  const categories = root.children ?? [];
  const arcs: Arc[] = [];
  const rootFocus: Focus = {
    id: ROOT_ID,
    name: data.name,
    depth: 0,
    parentId: null,
    color: "var(--chart-surface, var(--openbot-bg-canvas))",
    value: root.value ?? 0,
    a0: TOP,
    a1: TOP + TWO_PI,
  };
  const focusById = new Map<string, Focus>([[ROOT_ID, rootFocus]]);
  root.each((node) => {
    const parent = node.parent;
    if (!parent) {
      ids.set(node, ROOT_ID);
      return;
    }
    const parentId = ids.get(parent) ?? ROOT_ID;
    const id = `${parentId}/${parent.children?.indexOf(node) ?? 0}`;
    ids.set(node, id);
    const lineage = node.ancestors().reverse().slice(1);
    const top = lineage[0] ?? node;
    const category = categories.indexOf(top);
    const color =
      node.data.color ??
      seriesColor({ key: ids.get(top) ?? id, label: top.data.name, color: top.data.color }, category);
    const a0 = TOP + node.x0 * TWO_PI;
    const a1 = TOP + node.x1 * TWO_PI;
    arcs.push({
      id,
      name: node.data.name,
      depth: node.depth,
      value: node.value ?? 0,
      color,
      hasChildren: (node.children?.length ?? 0) > 0,
      trail: lineage.map((entry) => entry.data.name),
      ancestors: lineage.slice(0, -1).map((entry) => ids.get(entry) ?? ROOT_ID),
      a0,
      a1,
      delay: 0,
    });
    focusById.set(id, {
      id,
      name: node.data.name,
      depth: node.depth,
      parentId,
      color,
      value: node.value ?? 0,
      a0,
      a1,
    });
  });
  const delays = enterDelays(arcs);
  const timed = arcs.map((arc) => ({ ...arc, delay: delays.get(arc.id) ?? 0 }));
  return {
    arcs: timed,
    focusById,
    root: rootFocus,
    maxDepth: root.height,
    total: root.value ?? 0,
    maxDelay: Math.max(0, ...delays.values()),
  };
}

function enterDelays(arcs: readonly Arc[]): ReadonlyMap<string, number> {
  const rings = new Map<number, Arc[]>();
  for (const arc of arcs) rings.set(arc.depth, [...(rings.get(arc.depth) ?? []), arc]);
  const delays = new Map<string, number>();
  for (const [depth, ring] of rings) {
    const sorted = [...ring].sort((left, right) => clockwiseFraction(left.a0) - clockwiseFraction(right.a0));
    sorted.forEach((arc, index) => {
      delays.set(arc.id, (depth - 1) * RING_STAGGER + index * SEGMENT_STAGGER);
    });
  }
  return delays;
}

function clockwiseFraction(angle: number): number {
  const turned = angle - TOP;
  return (turned < 0 ? turned + TWO_PI : turned) / TWO_PI;
}

function isWithin(arc: Arc, ancestorId: string): boolean {
  return arc.id === ancestorId || arc.id.startsWith(`${ancestorId}/`);
}

function ringOptions(focusDepth: number, maxDepth: number, radius: number) {
  const oneLevel = radius / Math.max(1, maxDepth);
  if (focusDepth === 0) return { centerR: 0, ringWidth: oneLevel };
  const scale = Math.max(0.45, DRILL_CENTER_SCALE - Math.max(0, focusDepth - 1) * DRILL_CENTER_DEPTH_SHRINK);
  const centerR = oneLevel * scale;
  return { centerR, ringWidth: (radius - centerR) / Math.max(1, maxDepth - focusDepth) };
}

function geometryFor(arc: Arc, focus: Focus, maxDepth: number, radius: number): Geometry | null {
  if (arc.depth <= focus.depth || !isWithin(arc, focus.id)) return null;
  const { centerR, ringWidth } = ringOptions(focus.depth, maxDepth, radius);
  const relative = arc.depth - focus.depth;
  const span = focus.a1 - focus.a0;
  const mapAngle = (angle: number) => (span <= 1e-9 ? TOP : TOP + ((angle - focus.a0) / span) * TWO_PI);
  return {
    a0: mapAngle(arc.a0),
    a1: mapAngle(arc.a1),
    innerR: centerR + (relative - 1) * ringWidth,
    outerR: centerR + relative * ringWidth,
  };
}

function lerpGeometry(from: Geometry, to: Geometry, progress: number): Geometry {
  const middle = lerpAngle((from.a0 + from.a1) / 2, (to.a0 + to.a1) / 2, progress);
  const half = lerp((from.a1 - from.a0) / 2, (to.a1 - to.a0) / 2, progress);
  return {
    a0: middle - half,
    a1: middle + half,
    innerR: lerp(from.innerR, to.innerR, progress),
    outerR: lerp(from.outerR, to.outerR, progress),
  };
}

function lerpAngle(from: number, to: number, progress: number): number {
  let delta = to - from;
  while (delta > Math.PI) delta -= TWO_PI;
  while (delta < -Math.PI) delta += TWO_PI;
  return from + delta * progress;
}

function pointGeometry(source: Geometry): Geometry {
  const middle = (source.a0 + source.a1) / 2;
  const pin = Math.max(0, Math.min(((source.innerR + source.outerR) / 2) * 0.12, source.innerR));
  return { a0: middle, a1: middle, innerR: pin, outerR: pin };
}

function transitionGeometry(
  arc: Arc,
  from: Focus,
  to: Focus,
  maxDepth: number,
  radius: number,
  progress: number,
): Geometry | null {
  const start = geometryFor(arc, from, maxDepth, radius);
  const end = geometryFor(arc, to, maxDepth, radius);
  if (start && end) return lerpGeometry(start, end, progress);
  if (start) return lerpGeometry(start, pointGeometry(start), progress);
  if (end) return lerpGeometry(pointGeometry(end), end, progress);
  return null;
}

function hoverGrowForPath(hoverPop: number, ringWidth: number, pathLength: number): number {
  return Math.min(hoverPop, ringWidth * HOVER_GROW_SEGMENT_CAP, (ringWidth * HOVER_GROW_RING_BUDGET) / pathLength);
}

function maxHoverThickness(maxDepth: number, radius: number, hoverPop: number): number {
  const { ringWidth } = ringOptions(1, maxDepth, radius);
  return ringWidth + hoverGrowForPath(hoverPop, ringWidth, 1);
}

function growPadding(maxDepth: number, size: number, hoverPop: number): number {
  const pathLength = Math.max(1, maxDepth - 1);
  const segmentGrow = hoverGrowForPath(hoverPop, size / 2 / Math.max(1, maxDepth), pathLength);
  return Math.ceil(segmentGrow * pathLength + segmentGrow);
}

function hoverGrowTargets(
  layout: Layout,
  hovered: Arc,
  focus: Focus,
  radius: number,
  hoverPop: number,
): ReadonlyMap<string, number> {
  const targets = new Map<string, number>();
  const { ringWidth } = ringOptions(focus.depth, layout.maxDepth, radius);
  const segmentGrow = hoverGrowForPath(hoverPop, ringWidth, Math.max(1, hovered.depth - focus.depth));
  const cap = maxHoverThickness(layout.maxDepth, radius, hoverPop);
  for (const arc of layout.arcs) {
    const onPath = arc.id === hovered.id || hovered.ancestors.includes(arc.id);
    if (!onPath || arc.depth <= focus.depth) continue;
    const base = geometryFor(arc, focus, layout.maxDepth, radius);
    const thickness = base ? base.outerR - base.innerR : cap;
    targets.set(arc.id, thickness >= cap ? 0 : Math.min(segmentGrow, cap - thickness));
  }
  return targets;
}

function applyHoverGrow(base: Geometry, arc: Arc, growFor: (id: string) => number, cap: number): Geometry {
  const push = arc.ancestors.reduce((sum, id) => sum + growFor(id), 0);
  const own = growFor(arc.id);
  if (push <= 0 && own <= 0) return base;
  if (base.outerR - base.innerR >= cap) {
    return push <= 0 ? base : { ...base, innerR: base.innerR + push, outerR: base.outerR + push };
  }
  const innerR = base.innerR + push;
  return { ...base, innerR, outerR: Math.min(base.outerR + push + own, innerR + cap) };
}

function opacityForDepth(relativeDepth: number): number {
  return relativeDepth <= 1 ? 1 : Math.max(OPACITY_FLOOR, 1 - (relativeDepth - 1) * OPACITY_STEP);
}

function uprightDegrees(angle: number): number {
  const degrees = (angle * 180) / Math.PI - 90;
  if (degrees > 90) return degrees - 180;
  if (degrees < -90) return degrees + 180;
  return degrees;
}

function localProgress(elapsed: number, delay: number, duration: number): number {
  if (elapsed <= delay) return 0;
  return Math.min(1, (elapsed - delay) / duration);
}

function arcPath(geometry: Geometry, progress: number): string | undefined {
  if (progress <= 0) return undefined;
  const a0 = geometry.a0;
  const a1 = geometry.a0 + (geometry.a1 - geometry.a0) * Math.min(1, progress);
  const inner = geometry.innerR < 1 ? 0 : geometry.innerR;
  const outer = geometry.outerR;
  if (outer - inner < 0.5 || a1 - a0 < 0.001) return undefined;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const outerStart = `${Math.sin(a0) * outer} ${-Math.cos(a0) * outer}`;
  const outerEnd = `${Math.sin(a1) * outer} ${-Math.cos(a1) * outer}`;
  if (inner < 1) return `M 0 0 L ${outerStart} A ${outer} ${outer} 0 ${large} 1 ${outerEnd} Z`;
  const innerEnd = `${Math.sin(a1) * inner} ${-Math.cos(a1) * inner}`;
  const innerStart = `${Math.sin(a0) * inner} ${-Math.cos(a0) * inner}`;
  return `M ${outerStart} A ${outer} ${outer} 0 ${large} 1 ${outerEnd} L ${innerEnd} A ${inner} ${inner} 0 ${large} 0 ${innerStart} Z`;
}

function tween(
  durationMs: number,
  ease: (progress: number) => number,
  update: (progress: number) => void,
  done?: () => void,
): () => void {
  let frame = 0;
  const start = performance.now();
  const step = (time: number) => {
    const progress = Math.min(1, Math.max(0, (time - start) / durationMs));
    update(ease(progress));
    if (progress < 1) {
      frame = requestAnimationFrame(step);
      return;
    }
    frame = 0;
    done?.();
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

let labelContext: CanvasRenderingContext2D | null | undefined;

function labelMeasurer(element: HTMLElement | undefined): (text: string) => number {
  if (labelContext === undefined) labelContext = document.createElement("canvas").getContext("2d");
  const context = labelContext;
  if (!context || !element) return (text) => text.length * LABEL_CHARACTER_WIDTH;
  context.font = `${LABEL_FONT} ${getComputedStyle(element).fontFamily}`;
  return (text) => context.measureText(text).width;
}
