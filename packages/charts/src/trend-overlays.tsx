import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { TooltipNote } from "./chart-parts";
import { estimateLabelWidth, type FitPoint, linearFit, nearestRow, xPosition } from "./chart-scales";
import type { ChartMarker, ChartReferenceArea, ChartReferenceLine, ChartX } from "./chart-types";

const EDGE_TOLERANCE = 0.5;
const LABEL_INSET = 6;
const LABEL_LIFT = 2;
const REFERENCE_LABEL_HEIGHT = 18;
const MARKER_RADIUS = 4;
const MARKER_GROUP_RADIUS = 7;
const MARKER_LABEL_GAP = 6;
const MARKER_LABEL_OVERHANG = 16;

export const MARKER_ROOM = 26;
export const MARKER_LIFT = 13;

export type PlotBox = Readonly<{ left: number; right: number; top: number; bottom: number }>;

type Edge = Readonly<{ x1: number; y1: number; x2: number; y2: number }>;

type ReferenceLineShape = Edge & Readonly<{ label: string; style: JSX.CSSProperties }>;

type ReferenceAreaShape = Readonly<{
  x: number;
  y: number;
  width: number;
  height: number;
  edges: readonly Edge[];
  label: string;
  style: JSX.CSSProperties;
}>;

export type ReferenceShapes = Readonly<{
  lines: readonly ReferenceLineShape[];
  areas: readonly ReferenceAreaShape[];
}>;

export type ReferenceInput = Readonly<{
  lines: readonly ChartReferenceLine[] | undefined;
  areas: readonly ChartReferenceArea[] | undefined;
  box: PlotBox;
  horizontal: boolean;
  value: (value: number) => number;
  cross: (value: ChartX) => number | null;
  crossPad: number;
  labelsAbove?: boolean;
}>;

export type MarkerGlyph = Readonly<{
  key: string;
  x: number;
  row: number | null;
  count: number;
  label: string;
  showLabel: boolean;
  items: readonly ChartMarker[];
}>;

export type TrendSegment = Edge & Readonly<{ key: string; color: string }>;

export function referenceShapes(input: ReferenceInput): ReferenceShapes {
  const { box } = input;
  const lines = (input.lines ?? []).flatMap((line): ReferenceLineShape[] => {
    const across = (line.axis === "value") !== input.horizontal;
    const position = line.axis === "value" ? input.value(line.at) : input.cross(line.at);
    if (position === null || !within(position, across ? box.top : box.left, across ? box.bottom : box.right)) return [];
    const label = line.label ?? "";
    if (across) {
      return [
        {
          x1: box.left,
          x2: box.right,
          y1: position,
          y2: position,
          label,
          style: {
            left: `${box.right}px`,
            top: `${position}px`,
            "max-width": `${box.right - box.left}px`,
            transform:
              position < REFERENCE_LABEL_HEIGHT
                ? `translate(-100%, ${LABEL_LIFT}px)`
                : `translate(-100%, calc(-100% - ${LABEL_LIFT}px))`,
          },
        },
      ];
    }
    return [
      {
        x1: position,
        x2: position,
        y1: box.top,
        y2: box.bottom,
        label,
        style: standingLabel(position, label, input),
      },
    ];
  });
  const areas = (input.areas ?? []).flatMap((area): ReferenceAreaShape[] => {
    const across = (area.axis === "value") !== input.horizontal;
    const ends = areaEnds(area, input);
    if (ends === null) return [];
    const low = across ? box.top : box.left;
    const high = across ? box.bottom : box.right;
    const start = Math.max(low, Math.min(ends[0], ends[1]));
    const end = Math.min(high, Math.max(ends[0], ends[1]));
    if (end - start < EDGE_TOLERANCE) return [];
    const edges = [ends[0], ends[1]]
      .filter((edge) => within(edge, low, high))
      .map((edge) =>
        across
          ? { x1: box.left, x2: box.right, y1: edge, y2: edge }
          : { x1: edge, x2: edge, y1: box.top, y2: box.bottom },
      );
    const label = area.label ?? "";
    if (across) {
      return [
        {
          x: box.left,
          y: start,
          width: box.right - box.left,
          height: end - start,
          edges,
          label,
          style: {
            left: `${box.left + LABEL_INSET}px`,
            top: `${Math.min(start + LABEL_LIFT, box.bottom - REFERENCE_LABEL_HEIGHT)}px`,
            "max-width": `${Math.max(0, box.right - box.left - LABEL_INSET)}px`,
          },
        },
      ];
    }
    return [
      {
        x: start,
        y: box.top,
        width: end - start,
        height: box.bottom - box.top,
        edges,
        label,
        style: standingLabel(start, label, input, LABEL_LIFT),
      },
    ];
  });
  return { lines, areas };
}

export function markerGlyphs(
  markers: readonly ChartMarker[] | undefined,
  values: readonly (ChartX | null)[],
  positions: readonly number[],
  box: PlotBox,
): MarkerGlyph[] {
  const groups = new Map<string, { x: number; row: number | null; items: ChartMarker[] }>();
  (markers ?? []).forEach((marker, index) => {
    const x = xPosition(values, positions, marker.x);
    if (x === null || !within(x, box.left, box.right)) return;
    const row = nearestRow(values, marker.x);
    const key = row === null ? `marker-${index}` : `row-${row}`;
    const group = groups.get(key);
    if (group) group.items.push(marker);
    else groups.set(key, { x, row, items: [marker] });
  });
  const sorted = [...groups.entries()].sort((left, right) => left[1].x - right[1].x);
  return sorted.map(([key, group], index) => {
    const label = group.items[0]?.label ?? "";
    const next = sorted[index + 1]?.[1].x ?? box.right + MARKER_LABEL_OVERHANG;
    const room = next - group.x - MARKER_GROUP_RADIUS - MARKER_LABEL_GAP * 2;
    return {
      key,
      x: group.x,
      row: group.row,
      count: group.items.length,
      label,
      showLabel: estimateLabelWidth([label]) <= room,
      items: group.items,
    };
  });
}

export function markerNotes(glyphs: readonly MarkerGlyph[], row: number | null): TooltipNote[] {
  if (row === null) return [];
  return glyphs
    .filter((glyph) => glyph.row === row)
    .flatMap((glyph) =>
      glyph.items.map((item, index) => ({ key: `${glyph.key}-${index}`, label: item.label, detail: item.detail })),
    );
}

export function trendSegment(
  key: string,
  color: string,
  points: readonly FitPoint[],
  from: number,
  to: number,
): TrendSegment | null {
  const fit = linearFit(points);
  if (fit === null || to <= from) return null;
  return {
    key,
    color,
    x1: from,
    x2: to,
    y1: fit.intercept + fit.slope * from,
    y2: fit.intercept + fit.slope * to,
  };
}

export function trendKeys(option: boolean | readonly string[] | undefined, keys: readonly string[]): string[] {
  if (option === true) return [...keys];
  if (option === undefined || option === false) return [];
  return keys.filter((key) => option.includes(key));
}

export function ReferenceMarks(props: { shapes: ReferenceShapes }) {
  return (
    <g class="openbot-chart-references">
      <For each={props.shapes.areas} keyed={false}>
        {(area) => (
          <>
            <rect
              class="openbot-chart-reference-area"
              x={area().x}
              y={area().y}
              width={area().width}
              height={area().height}
            />
            <For each={area().edges} keyed={false}>
              {(edge) => (
                <line
                  class="openbot-chart-reference-edge"
                  x1={edge().x1}
                  x2={edge().x2}
                  y1={edge().y1}
                  y2={edge().y2}
                />
              )}
            </For>
          </>
        )}
      </For>
      <For each={props.shapes.lines} keyed={false}>
        {(line) => (
          <line class="openbot-chart-reference-line" x1={line().x1} x2={line().x2} y1={line().y1} y2={line().y2} />
        )}
      </For>
    </g>
  );
}

export function ReferenceLabels(props: { shapes: ReferenceShapes }) {
  return (
    <>
      <For each={props.shapes.areas} keyed={false}>
        {(area) => (
          <Show when={area().label !== ""}>
            <span class="openbot-chart-reference-label" style={area().style}>
              {area().label}
            </span>
          </Show>
        )}
      </For>
      <For each={props.shapes.lines} keyed={false}>
        {(line) => (
          <Show when={line().label !== ""}>
            <span class="openbot-chart-reference-label" style={line().style}>
              {line().label}
            </span>
          </Show>
        )}
      </For>
    </>
  );
}

export function MarkerMarks(props: {
  glyphs: readonly MarkerGlyph[];
  y: number;
  bottom: number;
  activeRow: number | null;
}) {
  return (
    <g class="openbot-chart-markers">
      <For each={props.glyphs} keyed={false}>
        {(glyph) => (
          <g class={["openbot-chart-marker", { "is-active": glyph().row !== null && glyph().row === props.activeRow }]}>
            <line
              class="openbot-chart-marker-guide"
              x1={glyph().x}
              x2={glyph().x}
              y1={props.y + markerRadius(glyph().count)}
              y2={props.bottom}
            />
            <circle class="openbot-chart-marker-dot" cx={glyph().x} cy={props.y} r={markerRadius(glyph().count)} />
            <Show when={glyph().count > 1}>
              <text class="openbot-chart-marker-count" x={glyph().x} y={props.y}>
                {glyph().count}
              </text>
            </Show>
          </g>
        )}
      </For>
    </g>
  );
}

export function MarkerLabels(props: { glyphs: readonly MarkerGlyph[]; y: number; activeRow: number | null }) {
  return (
    <For each={props.glyphs} keyed={false}>
      {(glyph) => (
        <Show when={glyph().showLabel}>
          <span
            class={[
              "openbot-chart-marker-label",
              { "is-active": glyph().row !== null && glyph().row === props.activeRow },
            ]}
            style={{ left: `${glyph().x + markerRadius(glyph().count) + MARKER_LABEL_GAP}px`, top: `${props.y}px` }}
          >
            {glyph().label}
          </span>
        </Show>
      )}
    </For>
  );
}

export function TrendMarks(props: {
  segments: readonly TrendSegment[];
  isDimmed: (key: string) => boolean;
  intro: boolean;
  contrast?: boolean;
}) {
  return (
    <g class={["openbot-chart-trends", { "openbot-chart-end-intro": props.intro }]}>
      <For each={props.segments} keyed={false}>
        {(segment) => (
          <line
            class={[
              "openbot-chart-trend",
              { "is-dimmed": props.isDimmed(segment().key), "is-contrast": props.contrast === true },
            ]}
            x1={segment().x1}
            x2={segment().x2}
            y1={segment().y1}
            y2={segment().y2}
            style={{ "--chart-trend-color": segment().color }}
          />
        )}
      </For>
    </g>
  );
}

export function OverlayList(props: {
  markers?: readonly ChartMarker[] | undefined;
  lines?: readonly ChartReferenceLine[] | undefined;
  areas?: readonly ChartReferenceArea[] | undefined;
  formatValue: (value: number) => string;
  formatX: (value: ChartX) => string;
}) {
  const lineValue = (line: ChartReferenceLine) =>
    line.axis === "value" ? props.formatValue(line.at) : props.formatX(line.at);
  const areaValue = (area: ChartReferenceArea) =>
    area.axis === "value"
      ? [props.formatValue(area.from), props.formatValue(area.to)]
      : [props.formatX(area.from), props.formatX(area.to)];
  const labelled = <T extends Readonly<{ label?: string }>>(items: readonly T[] | undefined) =>
    (items ?? []).filter((item) => (item.label ?? "") !== "");
  return (
    <Show when={(props.markers?.length ?? 0) + labelled(props.lines).length + labelled(props.areas).length > 0}>
      <ul class="openbot-chart-sr-only">
        <For each={props.markers ?? []} keyed={false}>
          {(marker) => (
            <li>
              <span>{props.formatX(marker().x)}</span> <span>{marker().label}</span>{" "}
              <span>{marker().detail ?? ""}</span>
            </li>
          )}
        </For>
        <For each={labelled(props.lines)} keyed={false}>
          {(line) => (
            <li>
              <span>{line().label}</span> <span>{lineValue(line())}</span>
            </li>
          )}
        </For>
        <For each={labelled(props.areas)} keyed={false}>
          {(area) => (
            <li>
              <span>{area().label}</span> <span>{areaValue(area())[0]}</span> <span>{areaValue(area())[1]}</span>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}

function areaEnds(area: ChartReferenceArea, input: ReferenceInput): readonly [number, number] | null {
  if (area.axis === "value") return [input.value(area.from), input.value(area.to)];
  const from = input.cross(area.from);
  const to = input.cross(area.to);
  if (from === null || to === null) return null;
  return from <= to ? [from - input.crossPad, to + input.crossPad] : [from + input.crossPad, to - input.crossPad];
}

export function hasStandingLabels(
  lines: readonly ChartReferenceLine[] | undefined,
  areas: readonly ChartReferenceArea[] | undefined,
  horizontal: boolean,
): boolean {
  const standing = (item: Readonly<{ axis: "value" | "x"; label?: string }>) =>
    (item.label ?? "") !== "" && (item.axis === "value") === horizontal;
  return (lines ?? []).some(standing) || (areas ?? []).some(standing);
}

function standingLabel(at: number, label: string, input: ReferenceInput, inset = 0): JSX.CSSProperties {
  const { box, labelsAbove } = input;
  const before = at - box.left - LABEL_INSET;
  const after = box.right - at - LABEL_INSET;
  const flip = after < estimateLabelWidth([label]) + LABEL_INSET * 2 && before > after;
  return {
    left: `${at + (flip ? -LABEL_INSET : LABEL_INSET)}px`,
    top: `${box.top + (labelsAbove ? 0 : inset)}px`,
    "max-width": `${Math.max(0, flip ? before : after)}px`,
    transform: `translate(${flip ? "-100%" : "0"}, ${labelsAbove ? `calc(-100% - ${LABEL_LIFT}px)` : "0"})`,
  };
}

function within(position: number, low: number, high: number): boolean {
  return position >= low - EDGE_TOLERANCE && position <= high + EDGE_TOLERANCE;
}

function markerRadius(count: number) {
  return count > 1 ? MARKER_GROUP_RADIUS : MARKER_RADIUS;
}
