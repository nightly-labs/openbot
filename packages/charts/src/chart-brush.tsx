import { useText } from "@openbot/ui/text";
import { createSignal, For } from "solid-js";
import { nearestIndex } from "./chart-scales";
import type { RowWindow } from "./chart-types";

const BRUSH_KEY_PAGE = 5;

export type BrushLine = Readonly<{ key: string; color: string; d: string }>;

type Drag = Readonly<{ mode: "start" | "end" | "pan" | "create"; anchor: number; window: RowWindow }>;

export type ChartBrushProps = Readonly<{
  lines: readonly BrushLine[];
  positions: readonly number[];
  titles: readonly string[];
  left: number;
  plotWidth: number;
  height: number;
  window: RowWindow;
  onChange: (next: RowWindow) => void;
}>;

export function ChartBrush(props: ChartBrushProps) {
  const { t } = useText();
  const [drag, setDrag] = createSignal<Drag | null>(null);
  const last = () => props.positions.length - 1;
  const edge = (index: number) => props.positions[index] ?? props.left;
  const startX = () => edge(props.window.start);
  const endX = () => edge(props.window.end);

  const indexAt = (element: HTMLElement, clientX: number) =>
    nearestIndex(props.positions, clientX - element.getBoundingClientRect().left) ?? 0;

  const commit = (start: number, end: number) => {
    const low = Math.max(0, Math.min(start, end));
    const high = Math.min(last(), Math.max(start, end));
    if (high <= low) return;
    if (low === props.window.start && high === props.window.end) return;
    props.onChange({ start: low, end: high });
  };

  const moveEdge = (side: "start" | "end", index: number) => {
    if (side === "start") commit(Math.min(index, props.window.end - 1), props.window.end);
    else commit(props.window.start, Math.max(index, props.window.start + 1));
  };

  const onPointerDown = (event: PointerEvent & { currentTarget: HTMLFieldSetElement }) => {
    if (event.button !== 0) return;
    const index = indexAt(event.currentTarget, event.clientX);
    const handle = event.target instanceof HTMLElement ? event.target.dataset.edge : undefined;
    const inside = index > props.window.start && index < props.window.end;
    const mode = handle === "start" || handle === "end" ? handle : inside ? "pan" : "create";
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ mode, anchor: index, window: props.window });
  };

  const onPointerMove = (event: PointerEvent & { currentTarget: HTMLFieldSetElement }) => {
    const current = drag();
    if (!current) return;
    const index = indexAt(event.currentTarget, event.clientX);
    if (current.mode === "start" || current.mode === "end") {
      moveEdge(current.mode, index);
      return;
    }
    if (current.mode === "create") {
      commit(current.anchor, index);
      return;
    }
    const span = current.window.end - current.window.start;
    const start = Math.min(Math.max(current.window.start + index - current.anchor, 0), last() - span);
    commit(start, start + span);
  };

  const onHandleKey = (side: "start" | "end", event: KeyboardEvent) => {
    const current = side === "start" ? props.window.start : props.window.end;
    const target = handleKeyTarget(event.key, current, last());
    if (target === undefined) return;
    event.preventDefault();
    moveEdge(side, target);
  };

  return (
    <fieldset
      class={["openbot-chart-brush", { "is-dragging": drag() !== null }]}
      style={{ height: `${props.height}px` }}
      aria-label={t("chart.range.label")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
      onDblClick={() => commit(0, last())}
    >
      <svg class="openbot-chart-svg" width="100%" height={props.height} aria-hidden="true">
        <For each={props.lines} keyed={false}>
          {(line) => <path class="openbot-chart-brush-line" d={line().d} stroke={line().color} />}
        </For>
        <rect class="openbot-chart-brush-shade" x="0" y="0" width={Math.max(0, startX())} height={props.height} />
        <rect class="openbot-chart-brush-shade" x={endX()} y="0" width="100%" height={props.height} />
        <rect
          class="openbot-chart-brush-window"
          x={startX()}
          y="0.5"
          width={Math.max(0, endX() - startX())}
          height={props.height - 1}
          rx="6"
        />
      </svg>
      <button
        type="button"
        class="openbot-chart-brush-handle"
        data-edge="start"
        style={{ left: `${startX()}px` }}
        role="slider"
        aria-label={t("chart.range.start")}
        aria-valuemin={0}
        aria-valuemax={last()}
        aria-valuenow={props.window.start}
        aria-valuetext={props.titles[props.window.start] ?? ""}
        onKeyDown={(event) => onHandleKey("start", event)}
      />
      <button
        type="button"
        class="openbot-chart-brush-handle"
        data-edge="end"
        style={{ left: `${endX()}px` }}
        role="slider"
        aria-label={t("chart.range.end")}
        aria-valuemin={0}
        aria-valuemax={last()}
        aria-valuenow={props.window.end}
        aria-valuetext={props.titles[props.window.end] ?? ""}
        onKeyDown={(event) => onHandleKey("end", event)}
      />
    </fieldset>
  );
}

function handleKeyTarget(key: string, current: number, last: number) {
  switch (key) {
    case "ArrowLeft":
    case "ArrowDown":
      return current - 1;
    case "ArrowRight":
    case "ArrowUp":
      return current + 1;
    case "PageDown":
      return current - BRUSH_KEY_PAGE;
    case "PageUp":
      return current + BRUSH_KEY_PAGE;
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return undefined;
  }
}
