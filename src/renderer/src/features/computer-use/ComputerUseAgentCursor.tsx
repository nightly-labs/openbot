import { prefersReducedMotion } from "@openbot/ui/utils";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";
import { agentPointerImage } from "../../agent-pointer";
import {
  agentCursorPointAt,
  agentCursorVelocityAt,
  type CursorMove,
  type CursorPoint,
  planAgentCursorMove,
} from "./agent-cursor-motion";

export interface ComputerUseAgentCursorProps {
  x: number;
  y: number;
  anchor?: CursorPoint | undefined;
  hidden?: boolean;
  name?: string | undefined;
  color?: string | undefined;
  pressedAt?: number | undefined;
  covered?: readonly CursorArea[];
}

export interface CursorArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ORIGIN: CursorPoint = { x: 0, y: 0 };

const NAME_OFFSET = 18;
const EDGE_GAP = 6;

const translate = (point: CursorPoint) => `${point.x}px ${point.y}px`;

const viewSize = () => ({ width: window.innerWidth, height: window.innerHeight });

const rectangle = (x: number, y: number, width: number, height: number) =>
  `M${x} ${y}H${x + width}V${y + height}H${x}Z`;

function clipOutside(
  covered: readonly CursorArea[] | undefined,
  frame: CursorPoint,
  view: { width: number; height: number },
) {
  if (!covered?.length) return undefined;
  const holes = covered.map((area) => rectangle(area.x - frame.x, area.y - frame.y, area.width, area.height));
  return `path(evenodd, "${[rectangle(-frame.x, -frame.y, view.width, view.height), ...holes].join(" ")}")`;
}

function CursorName(props: {
  name: string;
  color: string | undefined;
  onSize: (size: { width: number; height: number }) => void;
}) {
  let label!: HTMLSpanElement;
  onSettled(() => {
    const observer = new ResizeObserver(() => props.onSize({ width: label.offsetWidth, height: label.offsetHeight }));
    observer.observe(label);
    return () => {
      observer.disconnect();
      props.onSize({ width: 0, height: 0 });
    };
  });
  return (
    <span ref={label} class="computer-use-agent-cursor-name" style={{ background: props.color }}>
      {props.name}
    </span>
  );
}

export function ComputerUseAgentCursor(props: ComputerUseAgentCursorProps) {
  let pointer: HTMLDivElement | undefined;
  let anchor: CursorPoint = ORIGIN;
  let target: CursorPoint | null = null;
  let playing: { move: CursorMove; animation: Animation; pressed: boolean } | null = null;
  let lastPress: number | undefined;
  const image = createMemo(() => (props.color ? agentPointerImage(props.color) : undefined));
  const frame = () => props.anchor ?? ORIGIN;
  const local = () => ({ x: props.x - frame().x, y: props.y - frame().y });
  const [view, setView] = createSignal(viewSize());
  const [nameSize, setNameSize] = createSignal({ width: 0, height: 0 });

  onSettled(() => {
    const resize = () => setView(viewSize());
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  });

  const land = () => {
    if (!pointer || props.hidden) return;
    const ring = document.createElement("span");
    ring.className = "computer-use-agent-cursor-ripple";
    ring.addEventListener("animationend", () => ring.remove(), { once: true });
    pointer.prepend(ring);
  };

  const travel = (from: CursorPoint, to: CursorPoint, velocity: CursorPoint | undefined, pressed: boolean) => {
    if (!pointer || !("animate" in pointer) || prefersReducedMotion()) return;
    const move = planAgentCursorMove(from, to, velocity);
    const duration = move[move.length - 1]?.t ?? 0;
    if (duration <= 0) {
      if (pressed) land();
      return;
    }
    const animation = pointer.animate(
      move.map((sample) => ({ translate: translate(sample), offset: sample.t / duration })),
      { duration },
    );
    animation.startTime = document.timeline.currentTime;
    playing = { move, animation, pressed };
    animation.onfinish = () => {
      if (playing?.animation !== animation) return;
      const arrived = playing;
      playing = null;
      if (arrived.pressed) land();
    };
  };

  createEffect(
    () => ({ to: local(), frame: frame(), press: props.pressedAt }),
    ({ to, frame: next, press }) => {
      const previous = anchor;
      anchor = next;
      const pressed = press !== undefined && press !== lastPress;
      lastPress = press;
      if (target && target.x === to.x && target.y === to.y) {
        if (pressed && playing) playing.pressed = true;
        else if (pressed && !prefersReducedMotion()) land();
        return;
      }
      const elapsed = playing ? Number(playing.animation.currentTime ?? 0) : 0;
      const at = playing ? agentCursorPointAt(playing.move, elapsed) : target;
      const velocity = playing ? agentCursorVelocityAt(playing.move, elapsed) : undefined;
      playing?.animation.cancel();
      playing = null;
      target = to;
      if (!at) {
        if (pressed && !prefersReducedMotion()) land();
        return;
      }
      travel({ x: at.x + previous.x - next.x, y: at.y + previous.y - next.y }, to, velocity, pressed);
    },
  );

  return (
    <div
      class="computer-use-agent-cursor"
      aria-hidden="true"
      data-hidden={props.hidden ? "" : undefined}
      data-flip-x={props.x + NAME_OFFSET + nameSize().width + EDGE_GAP > view().width ? "" : undefined}
      data-flip-y={props.y + NAME_OFFSET + nameSize().height + EDGE_GAP > view().height ? "" : undefined}
      style={{
        translate: translate(frame()),
        "--computer-use-cursor-image": image(),
        "--computer-use-name-offset": `${NAME_OFFSET}px`,
        "--computer-use-cursor-color": props.color,
        "clip-path": clipOutside(props.covered, frame(), view()),
      }}
    >
      <div ref={pointer} class="computer-use-agent-cursor-pointer" style={{ translate: translate(local()) }}>
        <Show when={props.name}>{(name) => <CursorName name={name()} color={props.color} onSize={setNameSize} />}</Show>
      </div>
    </div>
  );
}
