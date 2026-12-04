import { createMemo, createSignal } from "solid-js";
import { createChartHover } from "./chart-hover";
import { createSpring } from "./chart-motion";
import type { TooltipPlacement, TooltipRow, TooltipState } from "./chart-parts";
import type { Point } from "./radial-geometry";

export type RadialTooltipTarget = Readonly<{ title: string; rows: readonly TooltipRow[]; x: number; y: number }>;

export type RadialTooltipFrame = Readonly<{ width: number; cx: number }>;

const TOOLTIP_ROOM = 200;

const shareFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 0 });

export function formatShare(share: number): string {
  return shareFormat.format(Number.isFinite(share) ? share : 0);
}

export function createRadialHover(count: () => number) {
  const hover = createChartHover(() => ({ start: 0, end: count() - 1 }));
  const [pointer, setPointer] = createSignal<Point | null>(null);
  const [linked, setLinked] = createSignal<number | null>(null);
  const own = () => hover.hover.index;
  const active = createMemo(() => own() ?? linked());

  return {
    own,
    active,
    pointer,
    link: (index: number | null) => setLinked(index),
    point: (index: number | null, at: Point) => {
      setPointer(at);
      hover.select(index, null);
    },
    keyDown: (event: KeyboardEvent) => {
      setPointer(null);
      hover.onKeyDown(event);
    },
    clear: () => {
      setPointer(null);
      hover.clear();
    },
  };
}

export function createRadialTooltip(
  target: () => RadialTooltipTarget | null,
  frame: () => RadialTooltipFrame,
  animate: () => boolean,
): () => TooltipState {
  const visible = createMemo(() => target() !== null);
  const shown = createMemo<RadialTooltipTarget | undefined>((previous) => target() ?? previous);
  const glide = () => visible() && animate();
  const x = createSpring(() => shown()?.x ?? 0, glide);
  const y = createSpring(() => shown()?.y ?? 0, glide);
  return createMemo(
    (): TooltipState => ({
      visible: visible(),
      x: x(),
      y: y(),
      width: frame().width,
      placement: outwardPlacement(shown()?.x ?? 0, frame()),
      title: shown()?.title ?? "",
      rows: shown()?.rows ?? [],
    }),
  );
}

function outwardPlacement(x: number, frame: RadialTooltipFrame): TooltipPlacement {
  if (x >= frame.cx) return x + TOOLTIP_ROOM <= frame.width ? "right" : "left";
  return x >= TOOLTIP_ROOM ? "left" : "right";
}
