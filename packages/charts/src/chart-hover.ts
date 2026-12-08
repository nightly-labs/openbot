import { createStore } from "solid-js";
import type { RowWindow } from "./chart-types";

type ChartHover = { index: number | null; offset: number | null };

export function createChartHover(range: () => RowWindow) {
  const [hover, setHover] = createStore<ChartHover>({ index: null, offset: null });

  const select = (index: number | null, offset: number | null) => {
    setHover((state) => {
      state.index = index;
      state.offset = offset;
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const bounds = range();
    if (bounds.end < bounds.start) return;
    const next = keyTarget(event.key, hover.index, bounds);
    if (next === undefined) return;
    event.preventDefault();
    select(next, null);
  };

  return {
    hover,
    select,
    onKeyDown,
    clear: () => select(null, null),
  };
}

function keyTarget(key: string, current: number | null, bounds: RowWindow): number | null | undefined {
  const inside = current === null ? null : Math.min(Math.max(current, bounds.start), bounds.end);
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return inside === null ? bounds.start : Math.min(bounds.end, inside + 1);
    case "ArrowLeft":
    case "ArrowUp":
      return inside === null ? bounds.end : Math.max(bounds.start, inside - 1);
    case "Home":
      return bounds.start;
    case "End":
      return bounds.end;
    case "Escape":
      return null;
    default:
      return undefined;
  }
}
