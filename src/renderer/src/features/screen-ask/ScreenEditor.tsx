import type { ScreenAskRect } from "@openbot/contracts/ipc";
import { shortcutKey } from "@openbot/contracts/shortcut-key";
import { ArrowUp, Check, EyeOff, Highlighter, IconButton, Pencil, Redo2, Separator, Square, Undo2 } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { createEffect, createSignal, For, onCleanup, onSettled } from "solid-js";
import { drawSelection } from "./screen-image";
import type { ScreenMark, ScreenTool } from "./screen-markup";
import type { ScreenPoint } from "./screen-targets";

const tools = [
  { id: "arrow", label: "agent.screenAsk.arrow", icon: ArrowUp },
  { id: "box", label: "agent.screenAsk.box", icon: Square },
  { id: "pen", label: "agent.screenAsk.pen", icon: Pencil },
  { id: "highlight", label: "agent.screenAsk.highlight", icon: Highlighter },
  { id: "cover", label: "agent.screenAsk.cover", icon: EyeOff },
] as const;

export function createScreenMarkup() {
  const [tool, setTool] = createSignal<ScreenTool>("arrow");
  const [marks, setMarks] = createSignal<readonly ScreenMark[]>([]);
  const [undone, setUndone] = createSignal<readonly ScreenMark[]>([]);

  function add(mark: ScreenMark) {
    setMarks((items) => [...items, mark]);
    setUndone([]);
  }

  function undo() {
    const mark = marks().at(-1);
    if (!mark) return;
    setUndone((items) => [...items, mark]);
    setMarks((items) => items.slice(0, -1));
  }

  function redo() {
    const mark = undone().at(-1);
    if (!mark) return;
    setMarks((items) => [...items, mark]);
    setUndone((items) => items.slice(0, -1));
  }

  function clear() {
    setMarks([]);
    setUndone([]);
  }

  return { tool, setTool, marks, undone, add, undo, redo, clear };
}

interface Stroke {
  id: number;
  mark: ScreenMark;
  line: ScreenPoint[];
  bounds: DOMRect;
}

export function ScreenEditor(props: {
  source: HTMLCanvasElement;
  area: ScreenAskRect;
  markup: ReturnType<typeof createScreenMarkup>;
  disabled: boolean;
  onDone: () => void;
}) {
  const { t } = useText();
  let canvas!: HTMLCanvasElement;
  let stroke: Stroke | null = null;
  let frame = 0;

  function paint() {
    const marks = props.markup.marks();
    drawSelection(props.source, canvas, props.area, stroke ? [...marks, stroke.mark] : marks);
  }

  createEffect(
    () => ({ source: props.source, area: props.area, marks: props.markup.marks() }),
    ({ source, area, marks }) => drawSelection(source, canvas, area, marks),
  );

  function point(event: PointerEvent, bounds: DOMRect) {
    const { x, y, width, height } = props.area;
    return {
      x: x + Math.round(width * Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width))),
      y: y + Math.round(height * Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))),
    };
  }

  function begin(event: PointerEvent) {
    if (props.disabled || stroke || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    const bounds = canvas.getBoundingClientRect();
    const start = point(event, bounds);
    const line: ScreenPoint[] = [];
    const weight = Math.max(2, (props.area.width / bounds.width) * 3);
    stroke = {
      id: event.pointerId,
      bounds,
      line,
      mark: { tool: props.markup.tool(), start, end: start, weight, line },
    };
  }

  function update(event: PointerEvent) {
    if (!stroke || stroke.id !== event.pointerId) return;
    const { mark, bounds, line } = stroke;
    const end = point(event, bounds);
    if (mark.end.x === end.x && mark.end.y === end.y) return;
    if (mark.tool === "pen") line.push(mark.end);
    mark.end = end;
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
    }
  }

  function cancel(event: PointerEvent) {
    if (stroke?.id !== event.pointerId) return;
    stroke = null;
    paint();
  }

  function finish(event: PointerEvent) {
    if (stroke?.id !== event.pointerId) return;
    update(event);
    const { mark } = stroke;
    stroke = null;
    cancelAnimationFrame(frame);
    frame = 0;
    const dx = mark.end.x !== mark.start.x;
    const dy = mark.end.y !== mark.start.y;
    const line = mark.tool === "arrow" || mark.tool === "pen";
    if (line ? dx || dy || mark.line.length > 0 : dx && dy) props.markup.add(mark);
    else paint();
  }

  onCleanup(() => cancelAnimationFrame(frame));
  onSettled(() => {
    canvas.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || props.disabled || stroke) return;
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest("input,textarea"))
      )
        return;
      const key = shortcutKey(event);
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      if (event.shiftKey || key === "y") props.markup.redo();
      else props.markup.undo();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <div class="screen-editor" inert={props.disabled}>
      <div class="screen-editor-tools" role="toolbar" aria-label={t("agent.screenAsk.markup")}>
        <For each={tools}>
          {(entry) => (
            <IconButton
              label={t(entry.label)}
              tooltip={t(entry.label)}
              variant="ghost"
              data-tool={entry.id}
              aria-pressed={props.markup.tool() === entry.id ? "true" : "false"}
              onClick={() => props.markup.setTool(entry.id)}
            >
              <Dynamic component={entry.icon} aria-hidden="true" />
            </IconButton>
          )}
        </For>
        <Separator orientation="vertical" />
        <IconButton
          label={t("menu.undo")}
          tooltip={t("menu.undo")}
          variant="ghost"
          disabled={!props.markup.marks().length}
          onClick={props.markup.undo}
        >
          <Undo2 aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t("menu.redo")}
          tooltip={t("menu.redo")}
          variant="ghost"
          disabled={!props.markup.undone().length}
          onClick={props.markup.redo}
        >
          <Redo2 aria-hidden="true" />
        </IconButton>
        <Separator orientation="vertical" />
        <IconButton label={t("common.done")} tooltip={t("common.done")} variant="ghost" onClick={props.onDone}>
          <Check aria-hidden="true" />
        </IconButton>
      </div>
      <canvas
        ref={canvas}
        class="screen-editor-image"
        width={props.area.width}
        height={props.area.height}
        style={{ "--crop-ratio": props.area.width / props.area.height, "--crop-width": `${props.area.width * 2}px` }}
        aria-label={t("agent.screenAsk.preview")}
        tabindex={0}
        onPointerDown={begin}
        onPointerMove={update}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onContextMenu={(event) => event.preventDefault()}
      />
    </div>
  );
}
