import type { AgentDockAgent, ScreenAskRect } from "@openbot/contracts/ipc";
import { IconButton, Scan, X } from "@openbot/ui";
import { avatarHeadColor } from "@openbot/ui/bloub-avatar";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, onSettled, Show, untrack } from "solid-js";
import { agentPointerImage } from "../../agent-pointer";
import { ScreenShortcutWelcome } from "./ScreenShortcutWelcome";
import { type ScreenPoint, selectionBetween } from "./screen-targets";

interface Drag {
  id: number;
  start: ScreenPoint;
  original: ScreenAskRect | null;
  anchor: ScreenPoint | null;
  moved: boolean;
}

const MIN_SIDE = 6;
const GRAB = 10;
const NAME_OFFSET = 18;
const EDGE_GAP = 6;

function ScreenAgentCursor(props: { agent: AgentDockAgent; at: ScreenPoint; view: { width: number; height: number } }) {
  const color = createMemo(() =>
    avatarHeadColor(props.agent.avatarSeed, props.agent.avatarHue, props.agent.avatarColor),
  );
  const image = createMemo(() => agentPointerImage(color()));
  const [size, setSize] = createSignal({ width: 0, height: 0 });
  let label!: HTMLSpanElement;

  onSettled(() => {
    const observer = new ResizeObserver(() => {
      setSize({ width: label.offsetWidth, height: label.offsetHeight });
    });
    observer.observe(label);
    return () => observer.disconnect();
  });

  return (
    <div
      class="screen-selection-cursor"
      aria-hidden="true"
      data-flip-x={props.at.x + NAME_OFFSET + size().width + EDGE_GAP > props.view.width ? "" : undefined}
      data-flip-y={props.at.y + NAME_OFFSET + size().height + EDGE_GAP > props.view.height ? "" : undefined}
      style={{
        translate: `${props.at.x}px ${props.at.y}px`,
        "--screen-cursor-image": image(),
        "--screen-name-offset": `${NAME_OFFSET}px`,
      }}
    >
      <span ref={label} class="screen-selection-name" style={{ background: color() }}>
        {props.agent.name}
      </span>
    </div>
  );
}

function covers(rect: ScreenAskRect, point: ScreenPoint, margin: number): boolean {
  const dx = point.x - rect.x;
  const dy = point.y - rect.y;
  return dx >= -margin && dy >= -margin && dx <= rect.width + margin && dy <= rect.height + margin;
}

function handle(rect: ScreenAskRect | null, point: ScreenPoint) {
  if (!rect) return null;
  const grab = Math.min(GRAB, Math.floor(Math.min(rect.width, rect.height) / 4));
  if (!covers(rect, point, grab)) return null;
  const dx = point.x - rect.x;
  const dy = point.y - rect.y;
  const x = dx < rect.width / 2 ? 0 : rect.width;
  const y = dy < rect.height / 2 ? 0 : rect.height;
  const nearSide = Math.abs(dx - x) <= grab;
  const nearEnd = Math.abs(dy - y) <= grab;
  if (nearSide && nearEnd) {
    return {
      cursor: (x === 0) === (y === 0) ? "nwse-resize" : "nesw-resize",
      anchor: { x: rect.x + rect.width - x, y: rect.y + rect.height - y },
    };
  }
  return (nearSide || nearEnd) && covers(rect, point, 0) ? { cursor: "move", anchor: null } : null;
}

function keepsSelection(rect: ScreenAskRect | null, point: ScreenPoint): rect is ScreenAskRect {
  return rect !== null && (handle(rect, point) !== null || covers(rect, point, 0));
}

function clamp(value: number, max: number): number {
  return Math.min(max, Math.max(0, Math.round(value)));
}

export function ScreenSelection(props: {
  welcome: boolean;
  onDismissWelcome: () => void;
  view: { width: number; height: number };
  workArea: ScreenAskRect;
  cursor: ScreenPoint;
  agent: AgentDockAgent | undefined;
  targets: (point: ScreenPoint) => ScreenAskRect | null;
  selection: ScreenAskRect | null;
  disabled: boolean;
  onSelect: (rect: ScreenAskRect, prompt?: boolean) => void;
  onDrag: (active: boolean) => void;
  onClose: () => void;
}) {
  const { t, format } = useText();
  const [pointer, setPointer] = createSignal(untrack(() => props.cursor));
  const [dragged, setDragged] = createSignal<ScreenAskRect | null>(null);
  const highlighted = createMemo(() => dragged() ?? props.selection ?? props.targets(pointer()));
  const cursorAgent = () => !props.disabled && !props.selection && !dragged() && props.agent;
  const cursor = () => {
    if (props.disabled) return "default";
    if (cursorAgent()) return "none";
    return handle(props.selection, pointer())?.cursor ?? "crosshair";
  };
  const hintAtBottom = () => props.cursor.y < props.workArea.y + 104;
  const hintY = () => (hintAtBottom() ? props.workArea.y + props.workArea.height - 70 : props.workArea.y + 22);
  const sizePosition = ({ x, y, width, height }: ScreenAskRect) => {
    const center = Math.max(60, Math.min(props.view.width - 60, x + width / 2));
    const top = y >= 40 ? -36 : Math.min(height + 12, props.view.height - y - 32);
    return { left: `${center - x}px`, top: `${top}px` };
  };
  let surface!: HTMLDivElement;
  function dismissWelcome() {
    props.onDismissWelcome();
    surface.focus();
  }
  let drag: Drag | null = null;
  const pointOf = (event: PointerEvent) => ({
    x: clamp(event.clientX, props.view.width),
    y: clamp(event.clientY, props.view.height),
  });

  function begin(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (props.disabled || drag || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    props.onDismissWelcome();
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = pointOf(event);
    const grabbed = handle(props.selection, start);
    setPointer(start);
    drag = {
      id: event.pointerId,
      start,
      original: props.selection,
      anchor: grabbed ? grabbed.anchor : start,
      moved: false,
    };
  }

  function shifted(rect: ScreenAskRect, dx: number, dy: number): ScreenAskRect {
    return {
      ...rect,
      x: clamp(rect.x + dx, props.view.width - rect.width),
      y: clamp(rect.y + dy, props.view.height - rect.height),
    };
  }

  function update(event: PointerEvent) {
    const point = pointOf(event);
    if (!drag) {
      setPointer(point);
      return;
    }
    if (event.pointerId !== drag.id) return;
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) props.onDrag(true);
    drag.moved = true;
    const rect =
      !drag.anchor && drag.original
        ? shifted(drag.original, dx, dy)
        : selectionBetween(drag.anchor ?? drag.start, point);
    setDragged(rect);
    return rect;
  }

  function cancel() {
    if (!drag) return;
    drag = null;
    setDragged(null);
    props.onDrag(false);
  }

  function finish(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const rect =
      update(event) ?? (keepsSelection(drag.original, drag.start) ? drag.original : props.targets(drag.start));
    setPointer(pointOf(event));
    cancel();
    if (rect && rect.width >= MIN_SIDE && rect.height >= MIN_SIDE) props.onSelect(rect);
  }

  onSettled(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || drag || props.disabled) return;
      if (event.target !== document.body && event.target !== document.documentElement && event.target !== surface)
        return;
      const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
      const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
      if (event.key === "Enter") {
        event.preventDefault();
        if (props.welcome) return dismissWelcome();
        const rect = highlighted();
        if (rect) props.onSelect(rect);
      } else if (dx || dy) {
        event.preventDefault();
        const rect = props.selection;
        if (rect) {
          const step = event.altKey ? 10 : 1;
          const next = event.shiftKey
            ? {
                ...rect,
                width: Math.max(MIN_SIDE, clamp(rect.width + dx * step, props.view.width - rect.x)),
                height: Math.max(MIN_SIDE, clamp(rect.height + dy * step, props.view.height - rect.y)),
              }
            : shifted(rect, dx * step, dy * step);
          props.onSelect(next, false);
          return;
        }
        const step = event.shiftKey ? 16 : 4;
        setPointer(({ x, y }) => ({
          x: clamp(x + dx * step, props.view.width - 1),
          y: clamp(y + dy * step, props.view.height - 1),
        }));
      }
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  });

  return (
    <>
      <div
        ref={surface}
        tabindex={0}
        class="screen-selection"
        role="application"
        aria-label={t("agent.screenAsk.title")}
        style={{ cursor: cursor() }}
        onPointerEnter={update}
        onPointerDown={begin}
        onPointerMove={update}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onContextMenu={(event) => {
          event.preventDefault();
          if (!props.disabled) props.onClose();
        }}
      >
        <Show when={highlighted()}>
          {(rect) => (
            <div
              class="screen-selection-frame"
              data-locked={props.selection || dragged() ? "" : undefined}
              style={{
                transform: `translate3d(${rect().x}px, ${rect().y}px, 0)`,
                width: `${rect().width}px`,
                height: `${rect().height}px`,
              }}
            >
              <Show when={props.selection || dragged()}>
                <i class="screen-selection-corner" />
                <i class="screen-selection-corner" />
                <i class="screen-selection-corner" />
                <i class="screen-selection-corner" />
              </Show>
              <Show when={dragged()}>
                <span class="screen-selection-size" style={sizePosition(rect())}>
                  {t("chat.media.size", { width: format.number(rect().width), height: format.number(rect().height) })}
                </span>
              </Show>
            </div>
          )}
        </Show>
        <Show when={cursorAgent()}>
          {(agent) => <ScreenAgentCursor agent={agent()} at={pointer()} view={props.view} />}
        </Show>
      </div>
      <Show when={props.welcome}>
        <ScreenShortcutWelcome onDismiss={dismissWelcome} />
      </Show>
      <Show when={!props.welcome && !props.selection && !dragged()}>
        <div
          class="screen-selection-hint"
          data-near={
            Math.abs(pointer().y - hintY() - 22) < 44 && Math.abs(pointer().x - props.view.width / 2) < 210
              ? ""
              : undefined
          }
          style={{ top: `${hintY()}px` }}
        >
          <Scan aria-hidden="true" />
          <span>{t("agent.screenAsk.select")}</span>
          <IconButton label={t("common.cancel")} variant="ghost" onClick={props.onClose}>
            <X aria-hidden="true" />
          </IconButton>
        </div>
      </Show>
    </>
  );
}
